import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, where, writeBatch, type DocumentData, type QueryConstraint, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "@/firebase/firebase";
import type { FeedPost } from "@/components/feed/Feed";
import { normalizePrivacy } from "@/services/privacy";
import { timestampMillis } from "@/types/timestamp";

interface PostOptions {
  viewerId?: string;
  authorId?: string;
  category?: string;
  maximum?: number;
  geoRange?: [string, string];
}

/** Queries prove the author's identity and public/follower audience to Rules.
 * Two authors per query keeps dependent document checks below the Rules limit.
 * Unauthorised post bodies never need to be downloaded and hidden afterward.
 */
export function listenToAccessiblePosts(options: PostOptions, next: (posts: FeedPost[]) => void, error: (error: Error) => void = () => {}) {
  const viewer = options.viewerId || auth.currentUser?.uid;
  if (!viewer) { next([]); return () => {}; }
  let active = true;
  let profiles: Map<string, DocumentData> | null = null;
  let follows: Set<string> | null = null;
  const blocked = [new Set<string>(), new Set<string>()];
  let blocksReady = 0;
  let signature = "";
  let generation = 0;
  let postStops: Unsubscribe[] = [];
  const rows = new Map<string, FeedPost[]>();
  const maximum = options.maximum || 220;
  const notify = () => {
    if (!active) return;
    const result = [...new Map([...rows.values()].flat().map(post => [post.id,post])).values()];
    result.sort((a,b) => timestampMillis(b.createdAt)-timestampMillis(a.createdAt));
    next(result.slice(0,maximum));
  };
  const refresh = () => {
    if (!profiles || !follows || blocksReady < 2 || !active) return;
    const groups: [string[], boolean][] = [[[],false],[[],true]];
    profiles.forEach((profile,uid) => {
      if (options.authorId && uid !== options.authorId) return;
      if (blocked.some(set=>set.has(uid))) return;
      if (uid === viewer || follows!.has(uid)) groups[0][0].push(uid);
      else if (normalizePrivacy(profile).account === "public") groups[1][0].push(uid);
    });
    groups.forEach(([ids])=>ids.sort());
    const key=JSON.stringify(groups);
    if(key===signature) return;
    signature=key;
    const current=++generation;
    postStops.forEach(stop=>stop()); postStops=[];
    rows.clear(); next([]); // Clear revoked content before new reads complete.
    const specs: {ids:string[];publicOnly:boolean;key:string}[]=[];
    for(const [ids,publicOnly] of groups) for(let i=0;i<ids.length;i+=2)
      specs.push({ids:ids.slice(i,i+2),publicOnly,key:`${publicOnly}:${i}`});
    let ready=0;
    if (!specs.length) { next([]); return; }
    specs.forEach(spec=>{
      const constraints:QueryConstraint[]=[where("uid","in",spec.ids)];
      if(spec.publicOnly) constraints.push(where("visibility","==","public"));
      if(options.category) constraints.push(where("category","==",options.category));
      if(options.geoRange) {
        constraints.push(where("locationSnapshot.geohash",">=",options.geoRange[0]),where("locationSnapshot.geohash","<=",options.geoRange[1]),orderBy("locationSnapshot.geohash"));
      } else constraints.push(orderBy("createdAt","desc"));
      constraints.push(limit(maximum));
      let first=true;
      postStops.push(onSnapshot(query(collection(db,"posts"),...constraints),snapshot=>{
        if (!active || current!==generation) return;
        rows.set(spec.key,snapshot.docs.map(snap=>({...snap.data(),id:snap.id}) as FeedPost).filter(post=>!(post as FeedPost & {deleted?:boolean}).deleted));
        if(first) {first=false;ready++;}
        if(ready===specs.length) notify();
      },issue=>{
        if(!active || current!==generation) return;
        if(first) {first=false;ready++;}
        rows.set(spec.key,[]); error(issue);
        if(ready===specs.length) notify();
      }));
    });
  };
  const directory = options.authorId ? doc(db,"users",options.authorId) : collection(db,"users");
  const stops:Unsubscribe[]=[];
  if(options.authorId) stops.push(onSnapshot(doc(db,"users",options.authorId),snapshot=>{profiles=new Map(snapshot.exists()?[[snapshot.id,snapshot.data()]]:[]);refresh();},error));
  else stops.push(onSnapshot(directory as ReturnType<typeof collection>,snapshot=>{profiles=new Map(snapshot.docs.map(snap=>[snap.id,snap.data()]));refresh();},error));
  stops.push(onSnapshot(query(collection(db,"follows"),where("followerId","==",viewer)),snapshot=>{follows=new Set(snapshot.docs.map(snap=>snap.data().followingId as string));refresh();},error));
  for (const [i,field,other] of [[0,"blockerId","blockedId"],[1,"blockedId","blockerId"]] as const) {
    let first=true;
    stops.push(onSnapshot(query(collection(db,"blocks"),where(field,"==",viewer)),snapshot=>{
      blocked[i]=new Set(snapshot.docs.map(snap=>snap.data()[other] as string));
      if(first){blocksReady++;first=false;} refresh();
    },error));
  }
  return()=>{active=false;generation++;stops.forEach(stop=>stop());postStops.forEach(stop=>stop());};
}

export function getAccessiblePosts(options:PostOptions={}) {
  if (!options.viewerId && !auth.currentUser) return Promise.resolve([] as FeedPost[]);
  return new Promise<FeedPost[]>((resolve,reject)=>{
    // A queued unsubscribe also handles an immediate empty result.
    let stop:Unsubscribe=()=>{};
    const finish=(callback:()=>void)=>queueMicrotask(()=>{stop();callback();});
    let sawEmpty=false;
    stop=listenToAccessiblePosts(options,posts=>{
      // refresh first clears old rows, then emits the completed query result.
      if(!posts.length && !sawEmpty){sawEmpty=true;return;}
      finish(()=>resolve(posts));
    },issue=>finish(()=>reject(issue)));
  });
}

const preparing = new Map<string, Promise<number>>();
export function prepareOwnPostAudience(uid:string) {
  const existing=preparing.get(uid);
  if(existing) return existing;
  const work=prepareLegacyPostAudience(uid).catch(issue=>{preparing.delete(uid);throw issue;});
  preparing.set(uid,work);
  return work;
}

/** Owners can classify only their own legacy posts. Existing audiences stay intact. */
export async function prepareLegacyPostAudience(uid:string) {
  const [profile,posts]=await Promise.all([getDoc(doc(db,"users",uid)),getDocs(query(collection(db,"posts"),where("uid","==",uid)))]);
  const visibility=normalizePrivacy(profile.data()).account === "private" ? "followers" : "public";
  const missing=posts.docs.filter(post=>!["public","followers","private"].includes(post.data().visibility));
  for(let start=0;start<missing.length;start+=200){
    const batch=writeBatch(db);
    missing.slice(start,start+200).forEach(post=>batch.update(post.ref,{visibility}));
    await batch.commit();
  }
  return missing.length;
}
