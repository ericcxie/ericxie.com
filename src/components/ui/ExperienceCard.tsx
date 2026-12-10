"use client";
// ExperienceCard.tsx
import { perch } from "@/components/little-guy/page";
import { cn } from "@/utils/cn";

type ExperienceItem = {
  company: string;
  position: string;
  date: string;
  logo: string;
  // Wide wordmarks need more room than the default 24px box (drawn at 5/6 size)
  logoWidth?: number;
  color: string;
  link: string;
  present: boolean;
  incoming: boolean;
};

// "05/2026 - 08/2026" -> "2026"; a range across years shows both, like "2022 – 2027"
const formatYears = (range: string) => {
  const [start, end] = range
    .split("-")
    .map((part) => part.trim().split("/")[1]);
  if (!start || !end) return range;
  return start === end ? end : `${start} – ${end}`;
};

export const ExperienceCard = ({
  item,
  className,
}: {
  item: ExperienceItem;
  className?: string;
}) => {
  return (
    <a
      href={item.link}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("block", className)}
    >
      <div className="flex items-center justify-between">
        {/* The little guy can sit on the logo */}
        <div
          {...perch("tile")}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-line-light bg-surface-light text-text-light-body dark:border-neutral-800 dark:bg-[#1a1a1a] dark:text-neutral-400"
        >
          {/* The logo file is used as a mask, so it renders as a silhouette in the text colour */}
          <span
            role="img"
            aria-label={`${item.company} logo`}
            className="h-5 bg-current"
            style={{
              width: ((item.logoWidth ?? 24) * 5) / 6,
              maskImage: `url(${item.logo})`,
              WebkitMaskImage: `url(${item.logo})`,
              maskSize: "contain",
              WebkitMaskSize: "contain",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskPosition: "center",
              WebkitMaskPosition: "center",
            }}
          />
        </div>
        <div className="ml-3 flex h-9 flex-grow flex-col justify-between">
          <span className="text-sm text-text-light-header dark:text-text-dark-header">
            {item.company}
            {item.present && (
              <span className="ml-1 rounded-lg bg-surface-light px-1.5 pb-0.5 pt-1 text-xs font-normal text-text-light-body dark:bg-[#252525] dark:text-text-dark-headerDark">
                Present
              </span>
            )}
            {item.incoming && (
              <span className="ml-1 rounded-lg bg-surface-light px-1.5 pb-0.5 pt-1 text-xs font-normal text-text-light-body dark:bg-[#252525] dark:text-text-dark-headerDark">
                Incoming
              </span>
            )}
          </span>
          <span className="text-sm text-text-light-body dark:text-text-dark-headerDark">
            {item.position}
          </span>
        </div>
        <span className="text-sm text-text-light-body dark:text-text-dark-headerDark">
          {formatYears(item.date)}
        </span>
      </div>
    </a>
  );
};
