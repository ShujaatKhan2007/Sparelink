// Lets TypeScript accept CSS side-effect imports without needing the "vite/client" types.
declare module "*.css";
declare module "*.png" {
  const src: string;
  export default src;
}
