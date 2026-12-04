import { UserRound } from "lucide-react";

const PORTRAITS = [
  { background: "#f1dfeb", skin: "#a65e41", hair: "#382736", top: "#875681" },
  { background: "#deeee7", skin: "#85513b", hair: "#232c2a", top: "#3d735e" },
  { background: "#f7e5d7", skin: "#e5aa84", hair: "#623c2e", top: "#b65e44" },
];

/** Original illustrations for the three fictional friends in the standard sample. */
export function SampleTravellerAvatar({ index, name }: { index: number; name: string }) {
  const frame = "size-8 shrink-0 rounded-[0.7rem] squircle";
  if (index === 0) {
    return (
      <span aria-hidden="true" className={`${frame} grid place-items-center bg-brand-50 text-brand-700`}>
        <UserRound className="size-4" />
      </span>
    );
  }
  if (index > 3) {
    return (
      <span aria-hidden="true" className={`${frame} grid place-items-center bg-tint font-semibold text-brand-800`}>
        {name[0]}
      </span>
    );
  }

  const { background, skin, hair, top } = PORTRAITS[index - 1];
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={frame}>
      <rect width="40" height="40" fill={background} />
      {index === 1 && <path d="M8 32V16a12 12 0 0 1 24 0v16h-5V18H13v14Z" fill={hair} />}
      {index === 3 && <path d="M9 29V16a11 11 0 1 1 22 0v13l-6-2H15Z" fill={hair} />}
      <path d="M4 40c1-8 7-11 16-11s15 3 16 11Z" fill={top} />
      <path d="M17 25h6v5a3 3 0 0 1-6 0Z" fill={skin} />
      <path d="M12 16a8 8 0 1 1 16 0v5a8 8 0 1 1-16 0Z" fill={skin} />
      {index === 1 && <path d="M10 19v-3a10 10 0 0 1 20 0v3c-3-1-6-4-7-8-3 4-7 6-13 8Z" fill={hair} />}
      {index === 2 && <path d="M11 17c-2-2-1-6 1-7 0-3 4-5 7-4 3-2 7 0 8 2 3 1 4 5 2 8l-1 1-1-5c-4 1-10 2-14 1l-1 4Z" fill={hair} />}
      {index === 3 && <path d="M10 19a10 10 0 0 1 20-3v3c-4-2-8-5-9-8-2 3-6 6-11 8Z" fill={hair} />}
      <circle cx="17" cy="20" r="0.85" fill="#30231f" />
      <circle cx="23" cy="20" r="0.85" fill="#30231f" />
      <path d="M18 24q2 2 4 0" fill="none" stroke="#673927" strokeWidth="1" strokeLinecap="round" />
      {index === 2 && <path d="M13.5 18h6v3a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1Zm7 0h6v3a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1Zm-1 1.5h1" fill="none" stroke="#233832" strokeWidth="0.9" />}
      {index === 1 && <path d="M11 22v2m18-2v2" stroke="#f1bc72" strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}
