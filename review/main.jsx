// Entry for review.html — the owner's standalone Review desk (see review/ReviewDesk.jsx).
// Same origin as the app, so the app's stored sign-in (storageKey "climbmatch-auth") is reused:
// signing in on ClimbMatch signs you in here.
import { createRoot } from "react-dom/client";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../src/AuthContext.tsx";
import { setQueryClient } from "../lib/queryClientRef.js";
import ReviewDesk from "./ReviewDesk.jsx";
import { framedByAnotherSite, showFramedNotice } from "../lib/frameGuard.js";
import { installErrorReporting, reportFailedRead, setErrorScreen } from "../lib/errorReport.js";

// The desk reports its own crashes and failed reads like any screen (lib/errorReport.js), under the name "desk".
installErrorReporting();
setErrorScreen("desk");
const qc = new QueryClient({ queryCache: new QueryCache({ onError: (error, query) => reportFailedRead(error, query.queryKey) }), defaultOptions: { queries: { networkMode: "always", retry: 1, refetchOnWindowFocus: false, staleTime: 30000 } } });
// lib/db.js's write helpers refresh the queue through this ref after each approve / reject / resolve.
setQueryClient(qc);

// Framed by another site (clickjacking): no desk, a link out instead -- lib/frameGuard.js.
if (framedByAnotherSite()) showFramedNotice();
else createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={qc}>
    <AuthProvider>
      <ReviewDesk />
    </AuthProvider>
  </QueryClientProvider>
);
