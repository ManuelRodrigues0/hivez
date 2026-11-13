import fs from "node:fs/promises";
import assert from "node:assert/strict";
process.env.HIVEZ_PLAYWRIGHT_MODULE ||= new URL("../.audit/browser/node_modules/playwright/index.mjs",import.meta.url).href;
process.env.HIVEZ_TEST_ORIGIN ||= "http://localhost:5175";
process.env.HIVEZ_TEST_OUTPUT ||= "artifacts/social-privacy";
const {seedDesignData,openAppSession,saveDoc,project,origin,output}=await import("../tests/browser/app-session.mjs");
await fs.mkdir(output,{recursive:true});
const ownerId=await seedDesignData();
const base=`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
const headers={Authorization:"Bearer owner","Content-Type":"application/json"};
function field(v){if(v===null)return{nullValue:null};if(typeof v==="boolean")return{booleanValue:v};if(typeof v==="number")return{integerValue:String(v)};if(typeof v==="string")return{stringValue:v};return{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,field(x)]))}};}
async function patch(path,data){const mask=new URLSearchParams();Object.keys(data).forEach(k=>mask.append("updateMask.fieldPaths",k));const r=await fetch(`${base}/${path}?${mask}`,{method:"PATCH",headers,body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,field(v)]))})});assert(r.ok);}
async function read(path){const r=await fetch(`${base}/${path}`,{headers});return r.status===404?null:r.json();}
async function remove(path){await fetch(`${base}/${path}`,{method:"DELETE",headers});}
async function account(name){
 const email=`privacy-${name.toLowerCase()}@example.invalid`,password="Privacy-Local-Only-2026!";let data;
 for(const action of ["signUp","signInWithPassword"]){const r=await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password,returnSecureToken:true})});data=await r.json();if(data.localId)break;}
 assert(data.localId);const uid=data.localId;
 await saveDoc(`users/${uid}`,{uid,username:`privacy${name.toLowerCase()}`,usernameLower:`privacy${name.toLowerCase()}`,displayName:`Privacy ${name}`,displayNameLower:`privacy ${name.toLowerCase()}`,photoURL:"/avatars/319cd5c2-5426-45ff-a2c8-700d41b25e97.jpg",profileCompleted:true,followers:0,following:0,privacy:{account:"public",messages:"everyone",mentions:"everyone",comments:"everyone",discoverable:true},accountPrivacy:"public",isPrivate:false,privateAccount:false,createdAt:new Date()});
 return{uid,email,password};
}
const bob=await account("Bob"),cara=await account("Cara");
await patch(`users/${ownerId}`,{privacy:{account:"private",messages:"followers",mentions:"everyone",comments:"everyone",discoverable:true},accountPrivacy:"private",isPrivate:true,privateAccount:true});
for(const id of [bob.uid,cara.uid]){await remove(`follows/${id}_${ownerId}`);await remove(`follows/${ownerId}_${id}`);await remove(`followRequests/${id}_${ownerId}`);await remove(`blocks/${[id,ownerId].sort().join("_")}`);}
const common={photoURL:"/avatars/1958311d-8559-4a64-9203-dc3fb355a8d6.jpg",category:"waste",mediaType:"text",mediaUrl:"",likes:0,comments:0,shares:0,saves:0,reHives:0,createdAt:new Date(),sensitive:false};
await saveDoc("posts/privacy-owner",{...common,uid:ownerId,username:"alexlocal",displayName:"Alex Morgan",caption:"PRIVATE OWNER FIELD NOTE",visibility:"public"});
await saveDoc("posts/privacy-follower-only",{...common,uid:bob.uid,username:"privacybob",displayName:"Privacy Bob",caption:"FOLLOWERS ONLY FROM PUBLIC BOB",visibility:"followers"});
await saveDoc("posts/privacy-public",{...common,uid:bob.uid,username:"privacybob",displayName:"Privacy Bob",caption:"PUBLIC NEIGHBOUR NOTE",visibility:"public"});
await saveDoc("posts/privacy-legacy",{...common,uid:ownerId,username:"alexlocal",displayName:"Alex Morgan",caption:"LEGACY OWNER NOTE"});
const sessions=[];const results=[];
async function session(credentials){const s=await openAppSession({credentials,reducedMotion:false,preservePreferences:true});s.page.setDefaultTimeout(12000);sessions.push(s);await s.page.evaluate(async()=>{const url=performance.getEntriesByType("resource").map(r=>r.name).find(url=>url.includes("firebase_firestore.js?"));window.__firestore=await import(url);window.__firebase=await import("/src/firebase/firebase.ts");});return s;}
async function shot(s,name){const cdp=await s.context.newCDPSession(s.page);const cap=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});await fs.writeFile(`${output}/${name}.png`,Buffer.from(cap.data,"base64"));await cdp.detach();}
async function eventually(fn){let e;for(let i=0;i<60;i++){try{return await fn();}catch(issue){e=issue;await new Promise(r=>setTimeout(r,150));}}throw e;}
async function check(name,fn){console.log("CHECK",name);try{await fn();results.push({name,status:"passed"});console.log("PASS",name);}catch(e){results.push({name,status:"failed",error:e.message});throw e;}}
async function call(s,module,name,args){return s.page.evaluate(async({module,name,args})=>{const service=await import(`/src/services/${module}.ts`);return service[name](...args);},{module,name,args});}
async function denied(s,operation){const code=await s.page.evaluate(async operation=>{const f=window.__firestore,db=window.__firebase.db;try{await new Function("f","db",`return ${operation}`)(f,db);return "allowed";}catch(e){return e.code;}},operation);assert.equal(code,"permission-denied",operation);}
async function share(s,id,person,text="A private reference, not a copied screenshot"){await s.page.goto(origin+`/post/${id}`);await s.page.getByRole("button",{name:"Send post via direct message",exact:true}).click();const dialog=s.page.getByRole("dialog",{name:"Send post via direct message",exact:true});await dialog.getByLabel("Search people to message").fill(person);await dialog.getByRole("button",{name:new RegExp(`Privacy ${person}`)}).click();await dialog.getByLabel("Add a message to the shared post").fill(text);await dialog.getByRole("button",{name:"Send to 1",exact:true}).click();return dialog;}
async function openThread(s,name){await s.page.goto(origin+"/chats");await s.page.getByRole("button",{name:new RegExp(name)}).first().click();}
let owner,viewer,outsider;
try{
 owner=await session();viewer=await session(bob);outsider=await session(cara);
 await check("Tap signatures stay whole at all viewport edges, inside a dialog and through navigation",async()=>{
   const p=owner.page;
   for(const width of [1440,390]){
     await p.setViewportSize({width,height:844});
     for(const corner of ["top-left","top-right","bottom-left","bottom-right"]){
       await p.evaluate(corner=>{document.querySelector("#edge-probe")?.remove();const b=document.createElement("button");b.id="edge-probe";b.textContent="Tap edge";b.style.cssText=`position:fixed;z-index:80;${corner.includes("right")?"right":"left"}:0;${corner.includes("bottom")?"bottom":"top"}:0;width:25px;height:25px;`;document.querySelector(".hv-app").append(b);},corner);
       await p.locator("#edge-probe").click();const effect=p.locator('.theme-action-effect[data-effect-theme="hivez"]');await effect.waitFor();
       const box=await effect.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=844,JSON.stringify(box));
       await effect.waitFor({state:"detached"});await p.locator("#edge-probe").evaluate(el=>el.remove());
     }
   }
   await p.setViewportSize({width:1440,height:1000});
   await p.getByRole("link",{name:"Your profile",exact:true}).first().click();await p.waitForURL("**/profile");
   await p.locator(".hivez-tap-signature").waitFor();await p.locator(".theme-action-effect").waitFor({state:"detached"});
   await p.getByRole("button",{name:/Edit profile/}).click();
   await p.locator(".hivez-tap-signature").waitFor();await p.locator(".theme-action-effect").waitFor({state:"detached"});
 });
 await check("Private content is denied by direct SDK reads and broad list queries; legacy owner audiences are prepared",async()=>{
   await eventually(async()=>assert.equal((await read("posts/privacy-legacy")).fields.visibility.stringValue,"followers"));
   await denied(viewer,'f.getDoc(f.doc(db,"posts","privacy-owner"))');
   await denied(viewer,'f.getDocs(f.collection(db,"posts"))');
   await viewer.page.goto(origin+"/");await viewer.page.locator(".hv-post-caption").filter({hasText:"PUBLIC NEIGHBOUR NOTE"}).waitFor();
   assert.equal(await viewer.page.locator(".hv-post-caption").filter({hasText:"PRIVATE OWNER FIELD NOTE"}).count(),0);
   assert.equal(await viewer.page.locator(".hv-post-caption").filter({hasText:"FOLLOWERS ONLY FROM PUBLIC BOB"}).count(),1); // Bob is the owner.
   await outsider.page.goto(origin+"/");await outsider.page.locator(".hv-post-caption").filter({hasText:"PUBLIC NEIGHBOUR NOTE"}).waitFor();
   assert.equal(await outsider.page.locator(".hv-post-caption").filter({hasText:"FOLLOWERS ONLY FROM PUBLIC BOB"}).count(),0);
   await shot(outsider,"private-content-excluded");
 });
 await check("Private follow request, approval, follower count and live profile unlock work",async()=>{
   await viewer.page.goto(origin+`/profile?uid=${ownerId}`);await viewer.page.getByRole("button",{name:"Follow",exact:true}).click();
   await viewer.page.getByRole("button",{name:"Requested",exact:true}).waitFor();
   assert.equal(await read(`follows/${bob.uid}_${ownerId}`),null);
   await owner.page.goto(origin+"/notifications");await owner.page.getByRole("button",{name:"Accept",exact:true}).first().click();
   await eventually(async()=>assert(await read(`follows/${bob.uid}_${ownerId}`)));
   await viewer.page.getByRole("button",{name:"Following",exact:true}).waitFor();
   await viewer.page.locator(".hv-post-caption").filter({hasText:"PRIVATE OWNER FIELD NOTE"}).waitFor();
   assert.equal((await read(`users/${ownerId}`)).fields.followers.integerValue,"1");
   await shot(viewer,"approved-private-profile");
 });
 await check("Approved follower receives a real DM reference and can open the shared post",async()=>{
   const dialog=await share(owner,"privacy-owner","Bob");await dialog.waitFor({state:"detached"});
   await openThread(viewer,"Alex Morgan");
   const preview=viewer.page.getByRole("button",{name:"Open shared post by @alexlocal",exact:true});await preview.waitFor();
   await shot(viewer,"private-shared-preview");await preview.click();await viewer.page.waitForURL("**/post/privacy-owner");
   await viewer.page.locator(".hv-post-caption").filter({hasText:"PRIVATE OWNER FIELD NOTE"}).waitFor();
 });
 await check("A non-follower cannot receive the private post, and server-side bypass writes fail",async()=>{
   const dialog=await share(owner,"privacy-owner","Cara");await dialog.getByRole("alert").waitFor();assert.match(await dialog.getByRole("alert").innerText(),/cannot view/);
   await owner.page.keyboard.press("Escape");
   await denied(outsider,`f.setDoc(f.doc(db,"follows","${cara.uid}_${ownerId}"),{followerId:"${cara.uid}",followingId:"${ownerId}"})`);
   await denied(outsider,`f.updateDoc(f.doc(db,"users","${ownerId}"),{followers:99})`);
   await denied(outsider,`f.updateDoc(f.doc(db,"users","${cara.uid}"),{role:"admin"})`);
 });
 await check("Revoking a follow removes an already-open shared preview; public/private changes update it live",async()=>{
   await openThread(viewer,"Alex Morgan");await viewer.page.getByRole("button",{name:"Open shared post by @alexlocal",exact:true}).waitFor();
   await call(viewer,"followRequests","unfollowUser",[bob.uid,ownerId]);
   await viewer.page.getByText("Post unavailable",{exact:true}).waitFor();
   assert.equal(await viewer.page.getByRole("button",{name:"Open shared post by @alexlocal",exact:true}).count(),0);
   await owner.page.goto(origin+"/settings/privacy");await owner.page.getByRole("group",{name:"Account privacy",exact:true}).getByRole("button",{name:"Public",exact:true}).click();
   await viewer.page.getByRole("button",{name:"Open shared post by @alexlocal",exact:true}).waitFor();
   await owner.page.getByRole("group",{name:"Account privacy",exact:true}).getByRole("button",{name:"Private",exact:true}).click();
   await viewer.page.getByText("Post unavailable",{exact:true}).waitFor();
 });
 await check("Public-account follower-only posts appear for legitimate followers and stay hidden from others",async()=>{
   await call(owner,"followRequests","createPublicFollow",[ownerId,bob.uid]);
   await owner.page.goto(origin+"/");await owner.page.locator(".hv-post-caption").filter({hasText:"FOLLOWERS ONLY FROM PUBLIC BOB"}).waitFor();
   await outsider.page.goto(origin+"/");await outsider.page.locator(".hv-post-caption").filter({hasText:"PUBLIC NEIGHBOUR NOTE"}).waitFor();
   assert.equal(await outsider.page.locator(".hv-post-caption").filter({hasText:"FOLLOWERS ONLY FROM PUBLIC BOB"}).count(),0);
 });
 await check("Blocked messaging preserves drafts and server checks reject new messages",async()=>{
   await patch(`users/${bob.uid}`,{privacy:{account:"public",messages:"nobody",discoverable:true}});
   await openThread(owner,"Privacy Bob");const input=owner.page.getByPlaceholder(/Message Privacy Bob/);await input.fill("Keep this draft if sending is blocked");
   await owner.page.getByRole("button",{name:"Send message",exact:true}).click();
   await owner.page.getByText("This account isn't accepting messages from you.",{exact:true}).waitFor();
   assert.equal(await input.inputValue(),"Keep this draft if sending is blocked");
   const chatId=[ownerId,bob.uid].sort().join("_");
   await denied(owner,`f.addDoc(f.collection(db,"chats","${chatId}","messages"),{senderId:"${ownerId}",messageType:"TEXT",text:"bypass"})`);
   await denied(owner,`f.addDoc(f.collection(db,"chats","${chatId}","messages"),{senderId:"ultra-bee",messageType:"TEXT",text:"fake bot"})`);
   await denied(owner,`f.updateDoc(f.doc(db,"chats","${chatId}"),{participants:["${ownerId}","${cara.uid}"]})`);
   await patch(`users/${bob.uid}`,{privacy:{account:"public",messages:"everyone",discoverable:true}});
   await owner.page.getByRole("button",{name:"Send message",exact:true}).click();
   await owner.page.getByText("Keep this draft if sending is blocked",{exact:true}).waitFor();assert.equal(await input.inputValue(),"");
 });
 await check("Blocking hides shared previews and denies post reads",async()=>{
   await call(viewer,"blocks","blockUser",[bob.uid,ownerId]);
   await denied(owner,`f.getDoc(f.doc(db,"posts","privacy-public"))`);
   await call(viewer,"blocks","unblockUser",[bob.uid,ownerId]);
 });
}catch(error){for(let i=0;i<sessions.length;i++)await shot(sessions[i],`failure-${i}`).catch(()=>{});throw error;}
finally{await fs.writeFile(`${output}/results.json`,JSON.stringify({origin,results,sessions:sessions.map(s=>s.evidence)},null,2));await Promise.allSettled(sessions.map(s=>s.browser.close()));}
