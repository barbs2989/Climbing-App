import Comments from "./Comments.tsx";
import type { CommentsProps } from "./Comments.tsx";

type GroupCommentsId = string | number;
/** Someone who can be @-mentioned: a member of the group. */
export type GroupCommentsMember = NonNullable<CommentsProps["mentionCandidates"]>[number];

/** The app's comment list and its handlers (lib/useCommentThreads.js), as App hands them to the group screens. */
export interface GroupCommentsThread {
  /** Whether you may write, and whether the read failed or is still on its way. */
  threadAccess: Pick<CommentsProps, "canPost" | "signedOutText" | "unavailable" | "loading">;
  comments: CommentsProps["comments"];
  addComment: CommentsProps["onAdd"];
  editComment: (id: GroupCommentsId, text: string) => void;
  replyComment: (parentId: GroupCommentsId, targetId: GroupCommentsId, text: string) => void;
  deleteComment: CommentsProps["onDelete"];
  likeComment: CommentsProps["onLike"];
  reactComment: CommentsProps["onReact"];
  modRemoveComment: CommentsProps["onModRemove"];
  blockedIds: CommentsProps["blockedIds"];
  blockClimber: CommentsProps["onBlock"];
  notifyMentions: (text: string, members: ReadonlyArray<GroupCommentsMember>, where: { group: string }) => void;
}
/** What the report sheet needs to know about a reported comment. */
export interface GroupCommentsReport { groupId: string; commentId: GroupCommentsId; commentText: string; commentAuthor?: GroupCommentsId | null }

export interface GroupCommentsProps {
  thread: GroupCommentsThread;
  /** `gp_<post>` or `ge_<event>`. */
  targetId: string;
  maxShown: number;
  /** The group's members, where writing "@name" tells them: a post's thread. An event's has none. */
  members?: ReadonlyArray<GroupCommentsMember>;
  groupId: string;
  /** An organizer may take a comment down. */
  canModerate: boolean;
  /** Report to the group's organizers; without it a comment reports through the app-wide sheet. */
  canReport: boolean;
  onReport: (report: GroupCommentsReport) => void;
  onViewProfile: NonNullable<CommentsProps["onViewProfile"]>;
}

/* THE COMMENTS UNDER A GROUP'S POST OR EVENT. One wiring of the app's comment handlers for both. */
export default function GroupComments({thread,targetId,maxShown,members,groupId,canModerate,canReport,onReport,onViewProfile}: GroupCommentsProps){
  const tellMentioned=(text: string)=>{if(members)thread.notifyMentions(text,members,{group:groupId});};
  return <Comments
    {...thread.threadAccess}
    targetId={targetId}
    maxShown={maxShown}
    comments={thread.comments}
    blockedIds={thread.blockedIds}
    onBlock={thread.blockClimber}
    onAdd={(id,text)=>{thread.addComment(id,text);tellMentioned(text);}}
    onEdit={(id,text)=>{thread.editComment(id,text);tellMentioned(text);}}
    onReply={(parentId,id,text)=>{thread.replyComment(parentId,id,text);tellMentioned(text);}}
    onDelete={thread.deleteComment}
    onLike={thread.likeComment}
    onReact={thread.reactComment}
    onModRemove={canModerate?thread.modRemoveComment:undefined}
    onReport={canReport?c=>onReport({groupId,commentId:c.id,commentText:c.text||"",commentAuthor:c.userId}):undefined}
    onViewProfile={onViewProfile}
    mentionCandidates={members}
  />;
}
