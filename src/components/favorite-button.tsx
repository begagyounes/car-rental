import Link from "next/link";
import { en } from "@/content/en";
import { removeFavorite, saveFavorite } from "@/lib/customer/actions";
import { ActionForm } from "./action-form";

export function FavoriteButton({
  carId,
  saved,
  signedIn,
}: {
  carId: string;
  // Null for anyone who is not a customer.
  saved: Set<string> | null;
  signedIn: boolean;
}) {
  if (!saved) {
    if (signedIn) return null;
    return (
      <Link href="/sign-in" className="underline">
        {en.listing.signInToSave}
      </Link>
    );
  }
  const isSaved = saved.has(carId);
  return (
    <ActionForm
      key={String(isSaved)}
      action={isSaved ? removeFavorite : saveFavorite}
      submit={isSaved ? en.listing.unsave : en.listing.save}
    >
      <input type="hidden" name="carId" value={carId} />
    </ActionForm>
  );
}
