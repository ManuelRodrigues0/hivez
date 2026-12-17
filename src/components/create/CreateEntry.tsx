import { useNavigate } from "react-router-dom";
import { ComposerHeader, CreateChoices, DispatchFooter } from "./ComposerParts";

export default function CreateEntry() {
  const navigate = useNavigate();
  return <main className="hv-dispatch dispatch-entry">
    <ComposerHeader label="CREATE A POST OR REPORT" onBack={() => navigate("/")} />
    <div className="dispatch-entry-body">
      <div className="dispatch-entry-intro"><p className="dispatch-eyebrow">CHOOSE WHAT TO CREATE</p><h1>Share a local update</h1><p>Report an issue, ask a question, or share something useful with your community.</p></div>
      <CreateChoices onReport={() => navigate("/create", { replace: true, state: { reportMode: true } })} onText={() => navigate("/create", { replace: true, state: { textMode: true, text: "" } })} />
    </div>
    <DispatchFooter>Choose a format to continue.</DispatchFooter>
  </main>;
}
