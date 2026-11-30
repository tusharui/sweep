import { useState } from "react";
import reactLogo from "./assets/react.svg";
import { invoke } from "@tauri-apps/api/core";

const controlClasses =
  "rounded-lg border border-transparent px-[1.2em] py-[0.6em] font-sans text-base font-medium bg-control-bg text-app-fg shadow-[0_2px_2px_rgba(0,0,0,0.2)] outline-none transition-[border-color] duration-[0.25s] dark:bg-control-bg-dark dark:text-app-fg-dark";

const logoClasses =
  "h-[6em] p-[1.5em] transition-[filter] duration-[0.75s] will-change-[filter]";

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name }));
  }

  return (
    <main className="flex flex-col items-center justify-center pt-[10vh] text-center">
      <h1 className="text-center">Welcome to Tauri + React</h1>

      <div className="flex justify-center">
        <a
          href="https://vite.dev"
          target="_blank"
          className="font-medium text-link no-underline hover:text-link-hover dark:hover:text-link-hover-dark"
        >
          <img
            src="/vite.svg"
            className={`${logoClasses} hover:drop-shadow-[0_0_2em_var(--color-glow-vite)]`}
            alt="Vite logo"
          />
        </a>
        <a
          href="https://tauri.app"
          target="_blank"
          className="font-medium text-link no-underline hover:text-link-hover dark:hover:text-link-hover-dark"
        >
          <img
            src="/tauri.svg"
            className={`${logoClasses} hover:drop-shadow-[0_0_2em_var(--color-glow-tauri)]`}
            alt="Tauri logo"
          />
        </a>
        <a
          href="https://react.dev"
          target="_blank"
          className="font-medium text-link no-underline hover:text-link-hover dark:hover:text-link-hover-dark"
        >
          <img
            src={reactLogo}
            className={`${logoClasses} hover:drop-shadow-[0_0_2em_var(--color-glow-react)]`}
            alt="React logo"
          />
        </a>
      </div>
      <p>Click on the Tauri, Vite, and React logos to learn more.</p>

      <form
        className="flex justify-center"
        onSubmit={(e) => {
          e.preventDefault();
          greet();
        }}
      >
        <input
          id="greet-input"
          className={`${controlClasses} mr-[5px]`}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Enter a name..."
        />
        <button
          type="submit"
          className={`${controlClasses} cursor-pointer hover:border-control-border-hover active:border-control-border-hover active:bg-control-active dark:active:bg-control-active-dark`}
        >
          Greet
        </button>
      </form>
      <p>{greetMsg}</p>
    </main>
  );
}

export default App;
