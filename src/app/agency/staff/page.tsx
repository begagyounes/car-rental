import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { agencyLinks, Frame } from "@/components/area";
import { Field, Section } from "@/components/fields";
import { en } from "@/content/en";
import { inviteStaff, removeStaff, revokeInvitation } from "@/lib/agency/actions";
import { requireAgency } from "@/lib/agency/membership";

async function Content() {
  const { supabase, agency, isOwner, suspended } = await requireAgency();
  const canEdit = isOwner && !suspended;
  const [members, invitations] = await Promise.all([
    supabase.rpc("list_members", { target: agency.id }),
    supabase
      .from("agency_invitations")
      .select("id, email, expires_at")
      .eq("agency_id", agency.id)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
  ]);
  if (members.error) throw members.error;

  const text = en.staff;
  return (
    <Frame title={text.title} links={agencyLinks}>
      <ul aria-label={text.title} className="flex flex-col gap-2">
        {members.data.map((m) => (
          <li key={m.user_id} className="flex flex-wrap items-center gap-3">
            <span>
              {m.full_name} ({m.email}): {en.agency.memberRole[m.role]}
            </span>
            {canEdit && m.role === "staff" && (
              <ActionForm action={removeStaff} submit={text.remove}>
                <input type="hidden" name="userId" value={m.user_id} />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <Section title={text.invite}>
          <ActionForm action={inviteStaff} submit={text.send}>
            <Field label={text.email} name="email" type="email" />
          </ActionForm>
        </Section>
      )}
      {canEdit && !!invitations.data?.length && (
        <Section title={text.pending}>
          <ul>
            {invitations.data.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {invitation.email}, {text.expires} {invitation.expires_at.slice(0, 10)}
                </span>
                <ActionForm action={revokeInvitation} submit={text.revoke}>
                  <input type="hidden" name="invitationId" value={invitation.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Frame>
  );
}

export default function StaffPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
