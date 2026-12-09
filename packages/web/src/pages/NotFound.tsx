import { Link } from "react-router-dom";
import { paths } from "../app/paths";

export function NotFound({ what }: { what?: string }) {
  return (
    <div>
      <h1>Not here</h1>
      <p className="muted">
        {what ? (
          <>
            <code>{what}</code> isn't in this build's multiplayer data. It may be campaign or Last Stand content, or it was
            removed in a patch.
          </>
        ) : (
          "That page doesn't exist."
        )}
      </p>
      <p>
        <Link to={paths.home()}>Back to the factions</Link>
      </p>
    </div>
  );
}
