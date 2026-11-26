import { pecahTautan } from "@/lib/tautan";

export default function TeksBertaut({ teks }: { teks: string }) {
  return (
    <>
      {pecahTautan(teks).map((potongan, index) =>
        potongan.jenis === "tautan" ? (
          <a
            key={index}
            href={potongan.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold underline decoration-2 underline-offset-2 break-words hover:text-primary"
          >
            {potongan.teks}
          </a>
        ) : (
          <span key={index}>{potongan.teks}</span>
        )
      )}
    </>
  );
}
