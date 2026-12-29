// only for supabase.test.js: the server function on this computer
import { handle } from "../supabase/index.ts";
Deno.serve({ port: 55480, hostname: "127.0.0.1" }, handle);
