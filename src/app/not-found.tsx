import { product } from "./brand";
import Link from "next/link";

export default function NotFound() {
  return <main className="reading"><span className="label">404</span>
    <h1>Page not found.</h1>
    <Link href="/">Return to {product} →</Link></main>;
}
