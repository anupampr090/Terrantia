import type { Metadata } from "next";
import Link from "next/link";
import BookingFlow from "@/components/book/BookingFlow";
import { MAX_GUESTS, isRealDate, nightsBetween, todayISO } from "@/lib/booking-schema";
import { getBookingRoom } from "@/lib/booking-rooms";
import { offers } from "@/lib/offers";

export const metadata: Metadata = {
  title: "Request your stay",
  alternates: { canonical: "/book" },
  description: "Check availability and send a booking request to Terrantia. Concept demo with placeholder prices.",
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function BookPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const yesterday = todayISO(new Date(new Date().getTime() - 86400000)); // slack for guests west of the server
  const checkIn = isRealDate(one(sp.checkIn)) && one(sp.checkIn) >= yesterday ? one(sp.checkIn) : "";
  const checkOut = checkIn && isRealDate(one(sp.checkOut)) && nightsBetween(checkIn, one(sp.checkOut)) > 0 ? one(sp.checkOut) : "";
  const g = parseInt(one(sp.guests), 10);
  const guests = Number.isFinite(g) ? Math.min(MAX_GUESTS, Math.max(1, g)) : 2;

  const room = getBookingRoom(one(sp.room))?.id ?? "";
  const offer = offers.find((o) => o.id === one(sp.offer))?.title ?? "";

  return (
    <>
      <header className="border-b border-hairline">
        <div className="container-x flex h-16 items-center md:h-20">
          <Link href="/" className="font-display inline-flex min-h-11 items-center text-[28px] tracking-tight text-ink no-underline">
            Terrantia
          </Link>
        </div>
      </header>
      <BookingFlow initial={{ checkIn, checkOut, guests }} initialRoom={room} offer={offer} />
    </>
  );
}
