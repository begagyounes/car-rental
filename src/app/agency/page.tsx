import { Area } from "@/components/area";
import { en } from "@/content/en";
import { createClient } from "@/lib/supabase/server";

async function Memberships({ userId }: { userId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agency_members")
    .select("role, agencies(id, name, status)")
    .eq("user_id", userId);
  if (error) throw error;

  const text = en.areas.agency;
  if (data.length === 0) return <p>{text.noAgency}</p>;

  return (
    <ul>
      {data.map(({ role, agencies }) => (
        <li key={agencies.id}>
          {agencies.name}: {text.status[agencies.status]} ({text.memberRole[role]})
        </li>
      ))}
    </ul>
  );
}

export default function AgencyPage() {
  return <Area role="agency">{(user) => <Memberships userId={user.id} />}</Area>;
}
