// This is the React app entry point. It wraps the entire app in BrowserRouter for routing
// and sets axios to always send cookies (needed for JWT auth).

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "@fontsource-variable/anek-latin/wght.css";
import "@fontsource-variable/anek-devanagari/wght.css";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>,
);
