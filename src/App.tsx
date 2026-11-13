import { Toaster } from "sonner";

import AppRouter from "./router/AppRouter";
import { ThemeTapEffects } from "@/components/appearance/ThemeExperience";

export default function App() {
  return (
    <>
      <AppRouter />
      <ThemeTapEffects />
      <Toaster richColors closeButton position="top-right" duration={2000} />
    </>
  );
}
