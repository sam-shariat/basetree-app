import LegacyBlockList from "./LegacyBlockList";
import BlockBuilder from "components/studio/BlockBuilder";
export default function ManageLinks({ json }: { json: any }) { return process.env.NEXT_PUBLIC_STUDIO_LEGACY_EDITOR === "true" ? <LegacyBlockList json={json} /> : <BlockBuilder profile={json} />; }
