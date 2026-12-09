import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { StileApp } from "@/components/StileApp";
import { hasTauriBridge } from "@/lib/native";
import "@/styles.css";

if (hasTauriBridge()) {
  document.documentElement.classList.add("stile-app");
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <StileApp />
    </StrictMode>,
  );
}
