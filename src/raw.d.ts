// Vite's `?raw` import, used by tests to read a file as text without Node APIs.
declare module '*?raw' {
  const text: string;
  export default text;
}
