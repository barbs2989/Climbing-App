import type { ReactNode, RefObject } from "react";
import { C, ME, groupMentionMatch, localYmd, nextMeetup, pubNameRow } from "../../ClimbMatchCore.jsx";
import { glowCard, knotHead } from "../../lib/accents.js";
import { VIEW_TAB } from "../../lib/buttonStyles.js";
import groupFeedOrder from "../../lib/groupFeedOrder.js";
import groupRoster from "../../lib/groupRoster.js";
import { groupVisOf } from "../../lib/groupRules.js";
import { isUid as _isUid } from "../../lib/isUid.js";
import { GroupAboutTab, GroupDiscussionTab, GroupEventsTab, GroupMembersTab } from "../../lib/lazyScreens.js";
import { photoThumb, thumbFallback } from "../../lib/photoThumb";
import { POP_BACK, POP_CLOSE } from "../../lib/popupChrome.js";
import type useGroupPageState from "../../lib/useGroupPageState.js";
import useGroupPostActions from "../../lib/useGroupPostActions.js";
import ActionIcon from "./ActionIcon.tsx";
import type { GroupAboutTabProps } from "./GroupAboutTab.tsx";
import type { GroupCommentsReport, GroupCommentsThread } from "./GroupComments.tsx";
import type { GroupDiscussionTabProps } from "./GroupDiscussionTab.tsx";
import type { GroupEventsTabProps } from "./GroupEventsTab.tsx";
import type { GroupMembersTabProps } from "./GroupMembersTab.tsx";
import GroupPostCard from "./GroupPostCard.tsx";
import type { GroupPostCardPerson, GroupPostCardPost, GroupPostCardReactTarget } from "./GroupPostCard.tsx";
import GroupPostMenu from "./GroupPostMenu.tsx";
import GroupPostShareSheet from "./GroupPostShareSheet.tsx";
import type { GroupPostShareSheetProps } from "./GroupPostShareSheet.tsx";
import ReactionPicker from "./ReactionPicker.tsx";
import type { SendToFriendsPerson } from "./SendToFriends.tsx";

type GroupPageId = string | number;
type GroupPageTab = "about" | "discussion" | "events" | "members";
/** The group: everything its four tabs read, and what the page itself draws. */
type GroupPageGroup = GroupAboutTabProps["cl"] & GroupDiscussionTabProps["cl"] & GroupEventsTabProps["cl"] & GroupMembersTabProps["cl"] & {
  name: string;
  memberIds?: GroupPageId[];
  moderatorIds?: GroupPageId[];
  memberCount?: number;
  /** An active member is seated (0178); "" / undefined where the group leaves them out. */
  invitePolicy?: string | null;
};
/** A live read; only what the page asks of one. */
interface GroupPageQuery<T = unknown> { data?: T; isPending?: boolean; isError?: boolean; refetch?: () => unknown }

/** What the four tabs are handed straight through, typed where each tab says what it reads. */
type GroupPageForTabs =
  Pick<GroupAboutTabProps, "createdGroups" | "groupNotifLevel" | "myGroupPrefsQ" | "setGroupForm" | "setGroupNotifOverride" | "setGroupVis"> &
  Pick<GroupDiscussionTabProps, "cmRefetch" | "groupAnyPerson" | "groupReportsQ" | "setGroupPosts" | "setGroupTopicFilter" | "setMemberAction" | "showToast" | "uid"> &
  Pick<GroupEventsTabProps, "eventsAll" | "groupEvMin" | "groupEventRow" | "setEventForm"> &
  Pick<GroupMembersTabProps, "groupAnyPerson" | "groupJoinReqCard" | "groupJoinReqsQ" | "groupReqsAll" | "membersOpen" | "openGrpBansQ" | "setGroupMods" | "setMemberAction" | "setMembersOpen">;

export interface GroupPageProps extends GroupPageForTabs {
  cl: GroupPageGroup;
  /** App scrolls the page to its top when another group opens in it (usePaneTop). */
  paneRef: RefObject<HTMLDivElement>;
  onClose: () => void;

  /* you and the group */
  joinedGroups: string[];
  pendingGroups: string[];
  /** Changes made in this visit, laid over the group's own rows: who is in it, who runs it, who can find it. */
  groupMembers: Record<string, GroupPageId[] | undefined>;
  groupMods: Record<string, GroupPageId[] | undefined>;
  groupVis: Record<string, string>;
  groupJoinTap: (cl: GroupPageGroup) => void;
  groupJoinBtnLabel: (cl: GroupPageGroup, long: boolean) => string;
  /** The group's picture, or its initial on a colour. */
  groupMark: (cl: GroupPageGroup, size: number) => ReactNode;

  /* what the page remembers and which tab is open */
  pageState: ReturnType<typeof useGroupPageState>;
  groupPageTab: { gid: string; tab: GroupPageTab } | null;
  setGroupPageTab: (tab: { gid: string; tab: GroupPageTab }) => void;

  /* the reads */
  myGroupsQ: GroupPageQuery;
  openGrpProfilesQ: GroupPageQuery<Array<{ id: string }>>;
  groupEventsQ: GroupPageQuery;
  groupFeedQ: GroupPageQuery;
  /** The open group's own feed, read as well once the shared one is full. */
  openGroupFeedQ: GroupPageQuery;
  openFeedOn: boolean;
  /** The database's groups you are in: a group missing from it has not been read yet. */
  dbGroupIds: string[];

  /* posts */
  groupPostsAll: Record<string, GroupPostCardPost[] | undefined>;
  groupPostByBlocked: (post: GroupPostCardPost) => boolean;
  groupPostWhen: (post: GroupPostCardPost) => string;
  /** Someone who posted and has since left. */
  groupPerson: (id: GroupPageId | undefined) => GroupPostCardPerson | null | undefined;
  groupTopicFilter: string | null;
  groupPostMore: Record<string, boolean | undefined>;
  setGroupPostMore: (f: (p: Record<string, boolean | undefined>) => Record<string, boolean | undefined>) => void;
  /** The post a shared link is bringing you to, then the one it lit. */
  groupPostFocus: { gid: string; pid: GroupPageId } | null;
  groupPostLit: GroupPageId | null;
  groupSavedPosts: GroupPageId[];
  setGroupSavedPosts: (f: (p: GroupPageId[]) => GroupPageId[]) => void;
  myPostSavesQ: GroupPageQuery;
  thread: GroupCommentsThread;

  /* the sheets over a post, held by App so that Back and the screen checks can see them */
  reactPickerFor: GroupPostCardReactTarget | null;
  setReactPickerFor: (target: GroupPostCardReactTarget | null) => void;
  postMenuFor: GroupPageId | null;
  setPostMenuFor: (postId: GroupPageId | null) => void;
  sharePostFor: GroupPageId | null;
  setSharePostFor: (postId: GroupPageId | null) => void;

  /* sending a post on */
  friends: SendToFriendsPerson[];
  friendsUnavailable: boolean;
  crewsToShareWith: GroupPostShareSheetProps["crews"];
  sendMsg: GroupPostShareSheetProps["sendToFriend"];
  sendCrewMsg: GroupPostShareSheetProps["sendToCrew"];

  /* what opens over or in place of the page */
  onInvite: (groupId: string) => void;
  onAppeal: (what: { kind: "group_post"; id: GroupPageId; label: string }) => void;
  onReport: (what: { groupId: string; postId?: GroupPageId } | GroupCommentsReport) => void;
  onViewProfile: (person: GroupPostCardPerson) => void;
  onFormCrew: (from: { name: string; private: boolean; people: unknown[]; meId: GroupPageId | null | undefined }) => void;

  save: Parameters<typeof useGroupPostActions>[0]["save"];
}

/** 0230 caps a post at 8 photos (a CHECK on group_posts.photos). */
const GROUP_POST_PHOTOS_MAX=8;
const GROUP_PAGE_TABS: Record<GroupPageTab, string>={events:"Events",discussion:"Discussion",members:"Members",about:"About"};
const isAccent=(color: string | undefined): color is string=>/^#[0-9a-f]{6}$/i.test(color||"");

/* THE OPEN GROUP: its name and what you can do with it, then four tabs. Each tab is its own file; this page works out
   who you are in the group, what is in its feed, and holds the sheets that open over a post.
   What a tap on a post changes is lib/useGroupPostActions.js. */
export default function GroupPage(p: GroupPageProps){
  const {cl,uid,pageState,thread}=p;

  /* ── who you are here ── */
  const joined=p.joinedGroups.indexOf(cl.id)>=0;
  const vis=groupVisOf(cl,p.groupVis);
  const isPrivate=vis==="private";
  /* your id in this group: a real one is keyed by account, one kept on this device by 0 */
  const meId=cl._db?uid:0;
  const memberIds=p.groupMembers[cl.id]||cl.memberIds||[];
  const modIds=p.groupMods[cl.id]||cl.moderatorIds||[];
  const isCreator=cl._db?!!uid&&cl.ownerId===uid:cl.ownerId===0;
  /* A MANAGER IS A MEMBER FIRST: the server requires an active manager for every manager's write (0178/0258), so
     someone who left does not keep the remove, invite and visibility controls. */
  const isMod=joined&&(isCreator||modIds.indexOf(meId as GroupPageId)>=0);
  const canInvite=isMod||(!!cl._db&&joined&&(cl.invitePolicy||"members")==="members");

  /* ── who is in it ── */
  const {asMember,mentionable,roster}=groupRoster({cl,memberIds,isMod,meId,profiles:p.openGrpProfilesQ.data,me:ME,publicName:pubNameRow});
  /* THE ROSTER IS FOR MEMBERS (owner 2026-10-15; enforced by RLS since 0318). Anyone else sees the count, never who. */
  const canSeeRoster=joined||isMod;
  const memberCount=canSeeRoster||!cl._db?roster.length:typeof cl.memberCount==="number"?cl.memberCount:null;

  /* ── its posts ── */
  const posts=p.groupPostsAll[cl.id]||[];
  const feed=groupFeedOrder({posts,comments:thread.comments as unknown[],isHidden:p.groupPostByBlocked,topic:p.groupTopicFilter,sort:pageState.groupFeedSort});
  const {updatePost,reactToPost,deletePost,toggleGroupSave}=useGroupPostActions({uid,cl,posts,groupFeedQ:p.groupFeedQ,myPostSavesQ:p.myPostSavesQ,groupSavedPosts:p.groupSavedPosts,setGroupSavedPosts:p.setGroupSavedPosts,setGroupPosts:p.setGroupPosts as Parameters<typeof useGroupPostActions>[0]["setGroupPosts"],setEditingGroupPostId:pageState.setEditingGroupPostId,setEditGroupPostDraft:pageState.setEditGroupPostDraft,save:p.save});
  const groupsUnavailable=!!p.myGroupsQ.isError;
  /* your groups have been read, and this one is among them; until then an empty tab would be a guess */
  const notReadYet=p.dbGroupIds.indexOf(cl.id)<0&&!groupsUnavailable;

  /* THE DRAFT BELONGS TO ITS GROUP: one shared draft followed you into the next group you opened, one tap from being
     posted there. The setters are bound to THIS group, so a post that fails after you have moved on goes back into
     the group it was written for. */
  const draft=pageState.groupDrafts[cl.id]||{};
  const setDraft=(key: string,empty: unknown)=>(value: unknown)=>{
    pageState.setGroupDrafts(all=>{
      const was=all[cl.id]||{};
      const next=typeof value==="function"?value(was[key]===undefined?empty:was[key]):value;
      return {...all,[cl.id]:{...was,[key]:next}};
    });
  };

  /* WHERE A GROUP OPENS (owner 2026-12-02). The tab you picked is kept per group. Before that, someone deciding whether
     to join reads About; a MEMBER has read it, so they land on Events when one is coming up (a group here is a community
     that meets up) and on the Discussion when none is. A link to a post or an event sets its own tab first. */
  const landOn: GroupPageTab=!joined?"about":nextMeetup(p.eventsAll[cl.id])?"events":"discussion";
  const tab=p.groupPageTab&&p.groupPageTab.gid===cl.id?p.groupPageTab.tab:landOn;
  const tabOrder: GroupPageTab[]=joined?["events","discussion","members","about"]:["about","discussion","events","members"];

  const drawPost=(post: GroupPostCardPost)=>{
    const formerMember={id:post.authorId as GroupPageId,name:"Former member",avatar:""};
    const author: GroupPostCardPerson | null=post.authorId===0?ME:cl._db?asMember(post.authorId)||p.groupPerson(post.authorId)||formerMember:null;
    if(!author)return null;
    const commentsOpen=pageState.expandedPostComments.indexOf(post.id)>=0;
    const stopEditing=()=>{pageState.setEditingGroupPostId(null);pageState.setEditGroupPostDraft("");};
    return <GroupPostCard
      key={post.id}
      post={post}
      author={author}
      groupId={cl.id}
      when={p.groupPostWhen(post)}
      lit={p.groupPostLit===post.id}
      commentCount={feed.commentsOf(post).length}
      commentsOpen={commentsOpen}
      onToggleComments={()=>pageState.setExpandedPostComments(open=>commentsOpen?open.filter(id=>id!==post.id):open.concat([post.id]))}
      shownInFull={p.groupPostMore}
      onShowInFull={key=>p.setGroupPostMore(m=>({...m,[key]:true}))}
      editText={pageState.editingGroupPostId===post.id?pageState.editGroupPostDraft:null}
      onEditText={pageState.setEditGroupPostDraft}
      onEditCancel={stopEditing}
      onEditSave={()=>{
        const text=pageState.editGroupPostDraft.trim();
        if(!text)return;
        updatePost(post.id,(was: GroupPostCardPost)=>({...was,text,edited:true}));
        thread.notifyMentions(pageState.editGroupPostDraft,mentionable,{group:cl.id});
        stopEditing();
      }}
      onOpenReactions={p.setReactPickerFor}
      onLike={()=>{
        p.setReactPickerFor(null);
        /* Like takes off whichever reaction you had, and gives the thumbs-up when you had none */
        const mine=((post.reactions||{})[0] as string | undefined)||"solid";
        reactToPost(post.id,mine);
      }}
      onOpenMenu={()=>p.setPostMenuFor(post.id)}
      onShare={()=>p.setSharePostFor(post.id)}
      onAppeal={()=>p.onAppeal({kind:"group_post",id:post.id,label:"this post’s removal"})}
      onViewProfile={p.onViewProfile}
      thread={thread}
      members={mentionable}
      canModerate={isMod&&!!cl._db}
      canReport={!!cl._db&&joined}
      onReport={p.onReport}
    />;
  };

  /* The post whose ⋯ menu is open; nothing when it has gone from the feed since. */
  const {postMenuFor,sharePostFor}=p;
  const menuPost=postMenuFor?posts.find(x=>x.id===postMenuFor):undefined;
  const mineToEdit=!!menuPost&&menuPost.authorId===0;
  /* only a real account can be blocked: a "Former member" placeholder has nobody behind it */
  const blockable=menuPost&&!mineToEdit&&cl._db&&_isUid(menuPost.authorId)?asMember(menuPost.authorId)||p.groupPerson(menuPost.authorId)||{id:menuPost.authorId as GroupPageId,name:"",avatar:""}:null;

  return <div style={{position:"fixed",inset:0,background:C.bg,zIndex:790,overflowY:"auto",overscrollBehavior:"contain",maxWidth:520,margin:"0 auto",boxSizing:"border-box"}} ref={p.paneRef} role="dialog" aria-modal="true" aria-label={cl.name}><div style={{maxWidth:520,margin:"0 auto",minHeight:"100%"}}>
    <div style={{position:"sticky",top:0,zIndex:2,background:C.bg,borderBottom:"1px solid "+C.borderLight,padding:"12px 16px",display:"flex",alignItems:"center",gap:12}}>
      <button title="Back" onClick={p.onClose} aria-label="Back" style={POP_BACK}>{"←"}</button>
      <span style={{fontSize:13,fontWeight:700,color:C.textSub,...knotHead(C.brand)}}>Group</span>
    </div>

    <GroupPageHeader cl={cl} mark={p.groupMark(cl,52)} isPrivate={isPrivate} memberCount={memberCount} joined={joined} pending={p.pendingGroups.indexOf(cl.id)>=0} joinLabel={long=>p.groupJoinBtnLabel(cl,long)} onJoinTap={()=>p.groupJoinTap(cl)} onInvite={canInvite?()=>p.onInvite(cl.id):null}/>

    {/* THE TABS ARE THE APP'S WORD SWITCH (VIEW_TAB), as on Profile and Ranks. Four words share the row, so the size follows the phone's width. */}
    <div className="cm-hscroll" data-cm-group-tabs="" style={{display:"flex",justifyContent:"space-between",gap:8,overflowX:"auto",borderBottom:"1px solid "+C.borderLight,marginTop:16,padding:"0 16px"}}>
      {tabOrder.map(k=>{const on=tab===k;return <button key={k} onClick={()=>p.setGroupPageTab({gid:cl.id,tab:k})} aria-current={on?"true":undefined} style={{...VIEW_TAB(C,on),fontSize:"clamp(13px,4.6vw,24px)",letterSpacing:"0.03em"}}>{GROUP_PAGE_TABS[k]}</button>;})}
    </div>

    <div style={{padding:"16px 16px 30px"}}>
      {/* THE WELCOME NOTE (0506): a member sees it at the top of Discussion until they close it, for this visit. */}
      {tab==="discussion"&&joined&&cl.welcomeText&&!pageState.grpWelcomeHidden[cl.id]?<div role="note" aria-label={"Welcome note from "+cl.name} style={{position:"relative",background:C.card,...glowCard(isAccent(cl.accent)?cl.accent:C.brand,C.card),borderRadius:12,padding:"12px 48px 12px 12px",marginBottom:16}}>
        <div style={{fontSize:12,fontWeight:800,color:C.label,textTransform:"uppercase",letterSpacing:0.4,marginBottom:4}}>{"Welcome to "+cl.name}</div>
        <div style={{fontSize:13,color:C.textSub,lineHeight:1.55,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{cl.welcomeText}</div>
        <button type="button" aria-label="Close the welcome note" onClick={()=>pageState.setGrpWelcomeHidden(h=>({...h,[cl.id]:true}))} style={{...POP_CLOSE,position:"absolute",top:6,right:6}}>{"✕"}</button>
      </div>:null}

      {tab==="about"?<GroupAboutTab cl={cl} createdGroups={p.createdGroups} groupNotifLevel={p.groupNotifLevel} isMod={isMod} joined={joined} myGroupPrefsQ={p.myGroupPrefsQ} myGroupsQ={p.myGroupsQ} rulesOpen={pageState.rulesOpen} setGroupForm={p.setGroupForm} setGroupNotifOverride={p.setGroupNotifOverride} setGroupReport={p.onReport} setGroupVis={p.setGroupVis} setRulesOpen={pageState.setRulesOpen} showToast={p.showToast} uid={uid} vis={vis}/>:null}

      {tab==="discussion"?<GroupDiscussionTab
        focusPostId={p.groupPostFocus&&p.groupPostFocus.gid===cl.id?p.groupPostFocus.pid:null}
        TODAY={localYmd()}
        _asMember={asMember}
        _phMax={GROUP_POST_PHOTOS_MAX}
        _presentTopics={feed.presentTopics}
        _shown={feed.shown}
        _tf={feed.topicInForce}
        cl={cl}
        cmRefetch={p.cmRefetch}
        composerMention={groupMentionMatch(draft.text||"",mentionable)}
        groupAnyPerson={p.groupAnyPerson}
        groupComposerAlts={draft.alts||{}}
        groupComposerPhotos={draft.photos||[]}
        groupDraft={draft.text||""}
        groupDraftTopic={draft.topic||null}
        feedPending={!!(cl._db&&joined&&(p.groupFeedQ.isPending||notReadYet||(p.openFeedOn&&p.openGroupFeedQ.isPending)))}
        feedUnavailable={!!(p.groupFeedQ.isError||(p.openFeedOn&&p.openGroupFeedQ.isError))}
        groupFeedQ={p.groupFeedQ}
        groupFeedSort={pageState.groupFeedSort}
        groupReportsQ={p.groupReportsQ}
        isCreator={isCreator}
        isMod={isMod}
        joined={joined}
        membObjs={mentionable}
        modIds={modIds}
        notifyMentions={thread.notifyMentions}
        pinnedPosts={feed.pinnedPosts}
        posts={posts}
        renderPost={drawPost}
        restPosts={feed.restPosts}
        setGroupComposerAlts={setDraft("alts",{})}
        setGroupComposerPhotos={setDraft("photos",[])}
        setGroupDraft={setDraft("text","")}
        setGroupDraftTopic={setDraft("topic",null)}
        setGroupFeedSort={pageState.setGroupFeedSort}
        setGroupPosts={p.setGroupPosts}
        setGroupTopicFilter={p.setGroupTopicFilter}
        setMemberAction={p.setMemberAction}
        showToast={p.showToast}
        uid={uid}
      />:null}

      {tab==="events"?<GroupEventsTab cl={cl} eventsAll={p.eventsAll} eventsPending={!!(cl._db&&joined&&(p.groupEventsQ.isPending||notReadYet))} groupEvMin={p.groupEvMin} groupEventRow={p.groupEventRow} groupEventsQ={p.groupEventsQ} grpPastAll={pageState.grpPastAll} isMod={isMod} joined={joined} setEventForm={p.setEventForm} setGrpPastAll={pageState.setGrpPastAll}/>:null}

      {tab==="members"?<GroupMembersTab
        _canSeeRoster={canSeeRoster}
        _isUid={_isUid}
        _meGid={meId}
        _memN={memberCount}
        _roster={roster}
        cl={cl}
        groupAnyPerson={p.groupAnyPerson}
        groupJoinReqCard={p.groupJoinReqCard}
        groupJoinReqsQ={p.groupJoinReqsQ}
        groupReqsAll={p.groupReqsAll}
        /* a failed profiles read is not an empty group: the rows would all read "A climber" with nothing said */
        grpProfilesUnavailable={!!(cl._db&&p.openGrpProfilesQ.isError)}
        isCreator={isCreator}
        isMod={isMod}
        joined={joined}
        membersOpen={p.membersOpen}
        modIds={modIds}
        myGroupsQ={p.myGroupsQ}
        openGrpBansQ={p.openGrpBansQ}
        setGroupMods={p.setGroupMods}
        setMemberAction={p.setMemberAction}
        setMembersOpen={p.setMembersOpen}
        setProfileModal={p.onViewProfile}
        setShowBanList={pageState.setShowBanList}
        showBanList={pageState.showBanList}
        showToast={p.showToast}
        uid={uid}
        vis={vis}
        onFormCrew={()=>p.onFormCrew({name:cl.name||"this group",private:isPrivate,people:roster,meId})}
      />:null}

      {/* The sheets over a post mount whichever tab is open. */}
      {p.reactPickerFor?<ReactionPicker anchor={p.reactPickerFor.el} hover={p.reactPickerFor.hover} current={p.reactPickerFor.my} onClose={()=>p.setReactPickerFor(null)} onPick={kind=>{if(p.reactPickerFor)reactToPost(p.reactPickerFor.id,kind);p.setReactPickerFor(null);}}/>:null}
      {sharePostFor?<GroupPostShareSheet
        groupId={cl.id}
        groupName={cl.name}
        postId={sharePostFor}
        friends={p.friends}
        friendsUnavailable={p.friendsUnavailable}
        crews={p.crewsToShareWith}
        signedIn={!!uid}
        sendToFriend={p.sendMsg}
        sendToCrew={p.sendCrewMsg}
        showToast={p.showToast}
        onClose={()=>p.setSharePostFor(null)}
      />:null}
      {postMenuFor&&menuPost?<GroupPostMenu
        mine={mineToEdit}
        isMod={isMod}
        saved={p.groupSavedPosts.indexOf(menuPost.id)>=0}
        pinned={!!menuPost.pinned}
        canReport={!!cl._db}
        blockable={blockable}
        onSave={()=>toggleGroupSave(menuPost,(on: boolean,stored: boolean)=>{if(!stored)p.showToast((on?"Post saved":"Removed from your saved posts")+" on this device");})}
        onPin={()=>updatePost(menuPost.id,(was: GroupPostCardPost)=>({...was,pinned:!was.pinned,pinnedAt:!was.pinned?Date.now():was.pinnedAt}))}
        onEdit={()=>{pageState.setEditingGroupPostId(menuPost.id);pageState.setEditGroupPostDraft(menuPost.text||"");}}
        onDelete={()=>deletePost(menuPost.id,mineToEdit)}
        onReport={()=>p.onReport({groupId:cl.id,postId:menuPost.id})}
        onBlock={person=>thread.blockClimber&&thread.blockClimber(person)}
        onClose={()=>p.setPostMenuFor(null)}
      />:null}
    </div>
  </div></div>;
}

interface GroupPageHeaderProps {
  cl: GroupPageGroup;
  mark: ReactNode;
  isPrivate: boolean;
  /** null when the count is not known. */
  memberCount: number | null;
  joined: boolean;
  /** You have asked to join and nobody has answered. */
  pending: boolean;
  joinLabel: (long: boolean) => string;
  onJoinTap: () => void;
  /** null when you may not invite. */
  onInvite: (() => void) | null;
}

/* THE TOP OF THE PAGE: cover, name, who can see it and how many are in it, Join and Invite, the organizers' announcement. */
function GroupPageHeader({cl,mark,isPrivate,memberCount,joined,pending,joinLabel,onJoinTap,onInvite}: GroupPageHeaderProps){
  /* A long name wraps beside the avatar: it starts level with the avatar's top and is a size smaller, rather than a
     five-line block on a 320px phone with the avatar floating at its middle. */
  const nameLength=String(cl.name||"").length;
  const wraps=nameLength>24;
  return <>
    {/* The group's own cover photo (0454); without one, its organizers' colour as a strip (0506); without either, its name comes first. */}
    {cl.coverUrl?<div aria-hidden="true" style={{height:150,overflow:"hidden",background:C.surface,borderBottom:"1px solid "+C.borderLight}}><img src={photoThumb(cl.coverUrl,520)} onError={thumbFallback} alt="" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/></div>:isAccent(cl.accent)?<div aria-hidden="true" style={{height:6,background:cl.accent}}/>:null}

    <div style={{padding:"16px 16px 0"}}>
      <div style={{display:"flex",alignItems:wraps?"flex-start":"center",gap:12}}>
        {mark}
        <div style={{fontSize:nameLength>32?19:22,fontWeight:800,lineHeight:1.15,minWidth:0,overflowWrap:"anywhere",paddingTop:wraps?2:0}}>{cl.name}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8,fontSize:13,color:C.textMuted,marginTop:8}}>
        <ActionIcon name={isPrivate?"lock":"globe"} size={14} color={C.textMuted}/>
        <span>{(isPrivate?"Private group":"Public group")+(memberCount==null?"":" · "+memberCount+(memberCount===1?" member":" members"))}</span>
      </div>
      <div style={{display:"flex",gap:8,marginTop:16}}>
        <button onClick={onJoinTap} aria-label={joinLabel(true)} style={{minHeight:36,padding:"8px 16px",borderRadius:18,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",border:joined?"1px solid "+C.green:pending?"1px solid "+C.border:"none",background:joined?C.greenBg:pending?C.surface:C.actionSolid,color:joined?C.green:pending?C.textMuted:C.onSolid}}>{joinLabel(!(joined||pending))}</button>
        {onInvite?<button onClick={onInvite} style={{alignSelf:"center",minHeight:36,padding:"8px 16px",borderRadius:18,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",border:"1px solid "+C.border,background:C.surface,color:C.text}}>+ Invite</button>:null}
      </div>
    </div>

    {/* THE ORGANIZERS' ANNOUNCEMENT (0506): for anyone who can open the group. */}
    {cl.announcement?<div role="note" aria-label="Announcement from the organizers" style={{display:"flex",gap:12,alignItems:"flex-start",margin:"16px 16px 0",padding:"12px 12px",borderRadius:12,background:C.amberBg,border:"1px solid "+C.amber}}>
      <span style={{flexShrink:0,display:"inline-flex",marginTop:1}}><ActionIcon name="megaphone" size={17} color={C.amber}/></span>
      <div style={{minWidth:0}}>
        <div style={{fontSize:11,fontWeight:800,color:C.amber,textTransform:"uppercase",letterSpacing:0.4,marginBottom:2}}>Announcement</div>
        <div style={{fontSize:13,color:C.text,lineHeight:1.5,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{cl.announcement}</div>
      </div>
    </div>:null}
  </>;
}
