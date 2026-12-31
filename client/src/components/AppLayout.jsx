import { Outlet } from "react-router-dom";
import { BudgetProvider } from "../context/BudgetContext.jsx";
import Navbar from "./Navbar.jsx";
import BudgetBanner from "./BudgetBanner.jsx";

export default function AppLayout() {
  return (
    <BudgetProvider>
      <div className="relative min-h-screen overflow-x-clip bg-amethyst">
        <div className="pointer-events-none fixed -left-40 top-20 h-96 w-96 rounded-full bg-neon/10 blur-[120px]" />
        <div className="pointer-events-none fixed -right-40 bottom-0 h-[26rem] w-[26rem] rounded-full bg-coral/10 blur-[140px]" />
        <Navbar />
        <BudgetBanner />
        <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>
    </BudgetProvider>
  );
}
