import { WorkspacePage, type WorkspaceProps } from "@/components/stays/workspace-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Moroccan Trip · Stay management", robots: { index: false, follow: false } };
export default function Page(props: WorkspaceProps) {
  return <WorkspacePage scope="admin" {...props} />;
}
