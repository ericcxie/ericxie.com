import Current from "@/components/Sections/Current";
import Experiences from "@/components/Sections/Experiences";
import LatestPosts from "@/components/Sections/LatestPosts";
import Projects from "@/components/Sections/Projects";
import { NameLedge } from "@/components/NameLedge";

export default function Home() {
  return (
    <main className="flex flex-col gap-10">
      <div>
        <NameLedge />
        <p
          className="mt-3 animate-in text-sm text-text-light-body dark:text-text-dark-headerDark md:text-[15px]"
          style={{ "--index": 1 } as React.CSSProperties}
        >
          I’m an engineering student and software engineer based in Toronto.
        </p>
      </div>
      <div
        className="animate-in"
        style={{ "--index": 3 } as React.CSSProperties}
      >
        <Projects />
      </div>
      <div
        className="animate-in"
        style={{ "--index": 4 } as React.CSSProperties}
      >
        <Experiences />
      </div>
      <div
        className="animate-in"
        style={{ "--index": 5 } as React.CSSProperties}
      >
        <LatestPosts />
      </div>
      <div
        className="animate-in"
        style={{ "--index": 6 } as React.CSSProperties}
      >
        <Current />
      </div>
    </main>
  );
}
