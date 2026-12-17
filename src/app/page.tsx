import { product } from "./brand";
import Home from "./home";
import { pageMetadata } from "./site-metadata";

export const metadata = pageMetadata(
  "",
  product + " — Safe transaction review",
  "Compare Safe transactions with an independent payment list. Inspect recipients, amounts and the full signing hash locally.",
);

export default Home;
