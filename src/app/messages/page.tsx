import { cookies } from "next/headers";
import { Mail } from "./components/mail";
import { accounts, mails } from "./data";

type Layout = number[];
type Collapsed = boolean;

export default function MailPage() {
  const layout = cookies().get("react-resizable-panels:layout:mail");
  const collapsed = cookies().get("react-resizable-panels:collapsed");

  const defaultLayout: Layout | undefined = layout
    ? (JSON.parse(layout.value) as Layout)
    : undefined;
  const defaultCollapsed: Collapsed | undefined = collapsed
    ? (JSON.parse(collapsed.value) as Collapsed)
    : undefined;

  return (
    <div className="hidden flex-col md:flex">
      <Mail
        accounts={accounts}
        mails={mails}
        defaultLayout={defaultLayout}
        defaultCollapsed={defaultCollapsed}
        navCollapsedSize={4}
      />
    </div>
  );
}
