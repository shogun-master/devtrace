export interface FileData {
  name: string;
  language: string;
  content: string;
}

export const BROKEN_REPO: Record<string, FileData> = {
  "index.html": {
    name: "index.html",
    language: "html",
    content: `<header class="header">Office Dashboard</header>
<button id="send-btn">Send Message</button>`,
  },

  "style.css": {
    name: "style.css",
    language: "css",
    content: `.header {
  position: fixed;
  z-index: -1; /* BUG: Header is trapped behind the main content */
  background: white;
}`,
  },

  "script.js": {
    name: "script.js",
    language: "javascript",
    content: `// BUG: Trying to select 'msg-btn' but HTML uses 'send-btn'
document.getElementById('msg-btn').addEventListener('click', () => {
  alert('Message Sent!');
});`,
  },

  "README.md": {
    name: "README.md",
    language: "markdown",
    content: `Mission: The 'Send Message' button is broken and the layout is hidden. Fix the header layering and make the button work.`,
  },
};

export const FILE_ORDER = ["README.md", "index.html", "style.css", "script.js"];
