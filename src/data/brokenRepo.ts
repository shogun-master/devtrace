import { TerminalLine } from "@/components/MockTerminal";

export interface FileData {
  name: string;
  language: string;
  content: string;
}

export interface Repository {
  id: string;
  name: string;
  activeFile: string;
  fileOrder: string[];
  files: Record<string, FileData>;
  validateSave: (filename: string, src: string, ts: string) => TerminalLine[];
}

export const REPOSITORIES: Repository[] = [
  {
    id: "acme-corp",
    name: "AcmeCorp Landing (CSS/JS)",
    activeFile: "README.md",
    fileOrder: ["README.md", "index.html", "style.css", "script.js"],
    files: {
      "index.html": {
        name: "index.html",
        language: "html",
        content: `<header class="header">Office Dashboard</header>\n<button id="send-btn">Send Message</button>`,
      },
      "style.css": {
        name: "style.css",
        language: "css",
        content: `.header {\n  position: fixed;\n  z-index: -1; /* BUG: Header is trapped behind the main content */\n  background: white;\n}`,
      },
      "script.js": {
        name: "script.js",
        language: "javascript",
        content: `// BUG: Trying to select 'msg-btn' but HTML uses 'send-btn'\ndocument.getElementById('msg-btn').addEventListener('click', () => {\n  alert('Message Sent!');\n});`,
      },
      "README.md": {
        name: "README.md",
        language: "markdown",
        content: `Mission: The 'Send Message' button is broken and the layout is hidden. Fix the header layering and make the button work.`,
      },
    },
    validateSave: (filename: string, src: string, ts: string) => {
      const lines: TerminalLine[] = [];
      if (filename === "style.css") {
        const hasZIndex = /z-index\s*:\s*-/.test(src);
        const hasTypo = /justify-content\s*:\s*spce/.test(src);
        if (hasZIndex) lines.push({ type: "error", text: "style.css: z-index with negative value found (header hidden)", ts });
        else lines.push({ type: "success", text: "style.css: z-index looks good ✔", ts });
        if (hasTypo) lines.push({ type: "error", text: "style.css: Unknown value for justify-content — typo?", ts });
        else lines.push({ type: "success", text: "style.css: Flexbox properties valid ✔", ts });
      }
      if (filename === "script.js") {
        const hasWrongId = /getElementById\s*\(\s*['"]msg-btn['"]\s*\)/.test(src) || /getElementById\s*\(\s*['"]btn-submit['"]\s*\)/.test(src);
        if (hasWrongId) {
          lines.push({ type: "error", text: "script.js: Cannot read property 'addEventListener' of null", ts });
        } else {
          lines.push({ type: "success", text: "script.js: Event listener wired correctly ✔", ts });
        }
      }
      if (filename === "index.html") {
        lines.push({ type: "success", text: "index.html: Markup valid ✔", ts });
      }
      return lines;
    }
  },
  {
    id: "todo-app",
    name: "TaskMaster Pro (Logic)",
    activeFile: "README.md",
    fileOrder: ["README.md", "index.html", "style.css", "script.js"],
    files: {
      "index.html": {
        name: "index.html",
        language: "html",
        content: `<div class="app-container">\n  <h1>My Tasks</h1>\n  <div class="input-group">\n    <input type="text" id="new-task" placeholder="Add a new task..." />\n    <button id="add-btn">Add</button>\n  </div>\n  <ul id="task-list">\n    <li class="task-item">Buy groceries <button class="delete-btn">X</button></li>\n  </ul>\n</div>`,
      },
      "style.css": {
        name: "style.css",
        language: "css",
        content: `body {\n  font-family: sans-serif;\n  background: #f4f4f4;\n  display: flex;\n  justify-content: center;\n  padding: 50px;\n}\n.app-container {\n  background: white;\n  padding: 20px;\n  border-radius: 8px;\n  box-shadow: 0 4px 6px rgba(0,0,0,0.1);\n  width: 300px;\n}\n/* BUG: Tasks are accidentally invisible due to a bad opacity utility */\n.task-item {\n  display: flex;\n  justify-content: space-between;\n  padding: 10px 0;\n  border-bottom: 1px solid #eee;\n  opacity: 0; \n}\n.delete-btn {\n  color: red;\n  cursor: pointer;\n}`,
      },
      "script.js": {
        name: "script.js",
        language: "javascript",
        content: `document.getElementById('add-btn').addEventListener('click', () => {\n  const input = document.getElementById('new-task');\n  const taskText = input; // BUG: Missing .value\n  \n  if (taskText === "") return;\n  \n  const list = document.getElementById('task-list');\n  const li = document.createElement('li');\n  li.className = 'task-item';\n  li.innerHTML = \`\${taskText} <button class="delete-btn">X</button>\`;\n  \n  list.appendChild(li);\n  input.value = '';\n});\n\n// BUG: Event delegation missing or not bound correctly to dynamically added items\ndocument.querySelectorAll('.delete-btn').forEach(btn => {\n  btn.addEventListener('click', (e) => {\n    e.target.parentNode.remove();\n  });\n});`,
      },
      "README.md": {
        name: "README.md",
        language: "markdown",
        content: `Mission: \n1. The Todo items are completely invisible! Fix the CSS so we can see them.\n2. Adding a new task adds '[object HTMLInputElement]' instead of the actual text. Fix the Javascript bound value access.\n3. Newly added tasks cannot be deleted because event listeners aren't bound to dynamic elements. Bind the handler so new items delete correctly.`,
      },
    },
    validateSave: (filename: string, src: string, ts: string) => {
      const lines: TerminalLine[] = [];
      if (filename === "style.css") {
        const hasOpacity0 = /opacity\s*:\s*0\s*;?/.test(src);
        if (hasOpacity0) lines.push({ type: "warning", text: "style.css: opacity: 0 found on items. They won't render correctly.", ts });
        else lines.push({ type: "success", text: "style.css: Output clarity restored ✔", ts });
      }
      if (filename === "script.js") {
        const hasFixedInput = /taskText\s*=\s*input\.value/.test(src) || /\$\{taskText\.value\}/.test(src);
        if (!hasFixedInput) lines.push({ type: "error", text: "script.js: Attempting to print the HTML node directly to DOM instead of its value.", ts });
        else lines.push({ type: "success", text: "script.js: Input capture valid ✔", ts });
        
        const hasDelegation = /addEventListener\s*\(\s*['"]click['"]\s*,\s*\(?e\)?\s*=>\s*\{[^}]*e\.target\.(matches|classList\.contains)/.test(src) || 
                              /list\.addEventListener/.test(src) || /document\.getElementById\('task-list'\)\.addEventListener/.test(src);
                              
        if (!hasDelegation && !src.includes("li.querySelector('.delete-btn').addEventListener")) {
          lines.push({ type: "warning", text: "script.js: Potential issue: Newly appended nodes will lack delete binding.", ts });
        } else {
          lines.push({ type: "success", text: "script.js: Event dispatch robust ✔", ts });
        }
      }
      return lines;
    }
  }
];

export const BROKEN_REPO = REPOSITORIES[0].files;
export const FILE_ORDER = REPOSITORIES[0].fileOrder;
