import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown01Icon, Download04Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Button } from "#/components/ui/button";
import { fileUrl, knownReleases, packages, type PackageId, type Release } from "#/lib/releases";

type System = "mac" | "linux" | "fedora" | "windows" | "phone";

function detectSystem(): System {
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone|iPad|Android|CrOS/.test(userAgent)) return "phone";
  // An iPad introduces itself as a Mac, but no Mac has a touch screen.
  if (/Macintosh/.test(userAgent)) return maxTouchPoints > 1 ? "phone" : "mac";
  if (/Windows/.test(userAgent)) return "windows";
  if (/Fedora|Red Hat|SUSE/i.test(userAgent)) return "fedora";
  return /Linux|X11/.test(userAgent) ? "linux" : "mac";
}

const never = () => () => {};
/** The pages are prerendered for a Mac and corrected in the browser. */
const useSystem = () => useSyncExternalStore(never, detectSystem, (): System => "mac");

const offers: Record<System, { label: string; file?: PackageId; note?: string }> = {
  mac: { label: "Download for Mac", file: "dmg" },
  linux: { label: "Download for Linux", file: "deb" },
  fedora: { label: "Download for Linux", file: "rpm" },
  windows: {
    label: "Download Hanoki",
    note: "There is no Windows version yet. These are for a Mac or Linux computer.",
  },
  phone: {
    label: "Download Hanoki",
    note: "Hanoki runs on a Mac or Linux computer, so open this page there.",
  },
};

const nextSteps: Record<PackageId, string> = {
  dmg: "Open the file and drag Hanoki to your Applications folder.",
  zip: "Unpack it and move Hanoki to your Applications folder.",
  deb: "Open the file with your software installer, or use apt install.",
  rpm: "Open the file with your software installer, or use dnf install.",
};

const megabytes = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

// Shared by every button on the page, and asked for once.
let request: Promise<Release[]> | undefined;
const loadReleases = () =>
  (request ??= fetch("/api/releases")
    .then((response) => (response.ok ? response.json() : knownReleases))
    .catch(() => knownReleases));

/** Starts the download for the visitor's system. The arrow opens every other file and version. */
export function DownloadButton({ size = "lg" }: { size?: "sm" | "lg" }) {
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [releases, setReleases] = useState(knownReleases);
  const [chosen, setChosen] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const [started, setStarted] = useState<{ file: PackageId; version: string }>();

  const { label, file, note } = offers[useSystem()];
  const latest = releases[0];
  const release = releases.find(({ version }) => version === chosen) ?? latest;

  useEffect(() => {
    let isCurrent = true;
    void loadReleases().then((list) => isCurrent && setReleases(list));
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  if (!latest || !release) return null;

  const start = (id: PackageId, version: string) => {
    setStarted({ file: id, version });
    setIsOpen(true);
  };
  const togglePanel = () => {
    setStarted(undefined);
    setIsOpen(!isOpen);
  };

  return (
    <div
      ref={root}
      className="download"
      data-size={size}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setIsOpen(false);
      }}
    >
      <div className="download-split">
        {file ? (
          <Button size={size} asChild>
            <a href={fileUrl(file, latest.version)} onClick={() => start(file, latest.version)}>
              {size === "lg" && <HugeiconsIcon icon={Download04Icon} />}
              {size === "lg" ? label : "Download"}
            </a>
          </Button>
        ) : (
          <Button size={size} onClick={togglePanel} aria-expanded={isOpen} aria-controls={panelId}>
            {size === "lg" ? label : "Download"}
          </Button>
        )}
        <Button
          ref={toggle}
          size={size}
          className="download-more"
          aria-label="Other versions and systems"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={togglePanel}
        >
          <HugeiconsIcon icon={ArrowDown01Icon} />
        </Button>
      </div>
      <div id={panelId} className="download-panel" hidden={!isOpen}>
        {started ? (
          <div role="status" className="download-started">
            <strong>Hanoki {started.version} is on its way</strong>
            <p>{nextSteps[started.file]}</p>
            <p>
              Nothing happening? <a href={fileUrl(started.file, started.version)}>Try again</a> or{" "}
              <button type="button" onClick={() => setStarted(undefined)}>
                pick another file
              </button>
              .
            </p>
          </div>
        ) : (
          <>
            {note && <p className="download-note">{note}</p>}
            <label>
              Version
              <select value={release.version} onChange={(event) => setChosen(event.target.value)}>
                {releases.map(({ version, date }) => (
                  <option key={version} value={version}>
                    {version}
                    {version === latest.version ? " (latest)" : ""}, {day.format(new Date(date))}
                  </option>
                ))}
              </select>
            </label>
            <ul>
              {packages.map(({ id, name, detail }) => {
                const bytes = release.sizes[id];
                return bytes ? (
                  <li key={id}>
                    <a
                      href={fileUrl(id, release.version)}
                      onClick={() => start(id, release.version)}
                    >
                      <span>
                        {name}
                        <small>{detail}</small>
                      </span>
                      <small>{megabytes(bytes)}</small>
                    </a>
                  </li>
                ) : null;
              })}
            </ul>
            <Link to="/download">How to install it</Link>
          </>
        )}
      </div>
    </div>
  );
}
