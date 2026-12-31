import { WorkspacePage, type WorkspaceProps } from "@/components/stays/workspace-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Moroccan Trip · Host dashboard", robots: { index: false, follow: false } };
export default function Page(props: WorkspaceProps) {
  return <WorkspacePage scope="host" {...props} />;
}
