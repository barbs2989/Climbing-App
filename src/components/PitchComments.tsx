import Comments, { type CommentsProps, type ThreadComment } from "./Comments.tsx";

/* A PITCH'S (or a travel leg's) OWN THREAD. Until 2026-12-02 this was a bare list and one input: no reply, no edit, no
   delete, no report, no block, so a wrong or abusive comment on a pitch could not be taken down by anyone, its author
   included. It is now the app's one thread component (owner, 2026-12-02: one discussion, done the same way everywhere),
   kept to the pitch's own target, and still showing only the first three until "Show N more comments" (owner's note,
   2026-10-25: "if many ppl comment on the pitch … a dropdown to read more"). */
/** A comment on a pitch, as the comments store holds it. */
export type PitchComment = ThreadComment;
/** What the route page hands every thread it draws: edit, delete, like, react, reply, block, open a profile, @mention. */
export type ThreadApi = Pick<CommentsProps, "onEdit" | "onDelete" | "onLike" | "onReact" | "onReply" | "onViewProfile" | "mentionCandidates" | "blockedIds" | "onBlock">;
export interface PitchCommentsProps {
  /** Which pitch the comments are on, e.g. `${routeId}_pitch_${label}`. */
  targetId: string;
  comments?: ReadonlyArray<ThreadComment> | null;
  /** The comments could not be loaded (as opposed to there being none). */
  commentsUnavailable?: boolean;
  /** Posts a comment; none when signed out. */
  onAdd?: ((targetId: string, text: string) => void) | null;
  /** Everything else a thread does; without it the thread can still be read and posted to. */
  api?: Partial<ThreadApi> | null;
  title?: string;
}
const PITCH_COMMENTS_SHOWN=3;
export default function PitchComments({targetId,comments,commentsUnavailable,onAdd,api,title="Pitch comments"}: PitchCommentsProps){
  const list=comments||[];const what=title==="Pitch comments"?"pitch":"section";
  /* A FAILED READ is not an empty pitch (check:topo-outage-copy): the empty line says the read failed instead of inviting the first comment, and anything already loaded is still drawn. */
  return <Comments {...(api||{})} title={title} targetId={targetId} comments={list} maxShown={PITCH_COMMENTS_SHOWN} unavailable={!!commentsUnavailable} unavailableText={"Couldn’t load the comments on this "+what+" — beta may already be here, so do not read this as none."} emptyText={"No comments yet — be the first to add beta for this "+(what==="pitch"?"exact pitch.":"section.")} canPost={!!onAdd} onAdd={function(t,x){if(onAdd)onAdd(String(t),x);}}/>;
}
