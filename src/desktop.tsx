import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DeckApp } from "@/components/deck-app";
import "@/styles.css";

document.documentElement.classList.add("stile-app");

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <DeckApp />
    </StrictMode>,
  );
}
