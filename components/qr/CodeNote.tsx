import FollowButton from "@/components/follow/FollowButton";

// A one-line note for visitors who arrive from a printed code that no longer works.
//   kind "expired": on the artist's page (/@handle?expired=1)
//   kind "unknown": on the homepage (/?code=unknown)
//   kind "soon":    on the artist's page (/@handle?soon=1), the code's piece is still in review; pass handle for Follow
export default function CodeNote({ kind, name, handle }: { kind: "expired" | "unknown" | "soon"; name?: string; handle?: string }) {
  const firstName = (name || "").trim().split(/\s+/)[0] || "the artist";
  return (
    <div className="bg-ink text-white" role="status">
      <p className="mx-auto flex max-w-[1240px] items-center gap-2.5 px-4 py-2.5 text-[14px] sm:px-6">
        <i className="paint-dab h-3 w-3" style={{ ["--dab" as string]: "#ffd43b" }} aria-hidden="true" />
        {kind === "soon"
          ? (
            <span>
              This piece goes live soon.{" "}
              {handle ? (
                <FollowButton handle={handle} firstName={firstName} label={`Follow ${firstName} to hear when it does`} className="font-bold text-sticker underline underline-offset-2" />
              ) : null}
            </span>
          )
          : kind === "expired"
          ? <span>This code has ended. Here&rsquo;s {name ? <b className="text-sticker">{name}</b> : "the artist"}&rsquo;s work.</span>
          : <span>We couldn&rsquo;t find that code. Have a look around.</span>}
      </p>
    </div>
  );
}
