import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TrialBanner, { timeLeft } from "@/components/onboarding/TrialBanner";
import TrialEndedPage from "@/app/trial-ended/page";

const now = Date.parse("2027-01-01T14:00:00+01:00");

describe("free trial", () => {
  it("counts down in the largest useful units", () => {
    expect(timeLeft("2027-01-15T14:00:00+01:00", now)).toBe("14 days 0 hours");
    expect(timeLeft("2027-01-01T19:30:00+01:00", now)).toBe("5 hours 30 minutes");
    expect(timeLeft("2027-01-01T14:01:00+01:00", now)).toBe("1 minute");
    expect(timeLeft("2026-12-31T14:00:00+01:00", now)).toBe("0 minutes");
  });

  it("offers a way to subscribe while the trial runs and after it ends", () => {
    render(<TrialBanner endsAt={new Date(Date.now() + 3 * 86400000).toISOString()} />);
    expect(screen.getByRole("link", { name: "Subscribe" })).toHaveAttribute("href", "/subscription");

    render(<TrialEndedPage />);
    expect(screen.getByRole("link", { name: "Choose a plan" })).toHaveAttribute("href", "/subscription");
  });
});
