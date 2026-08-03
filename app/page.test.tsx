import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("foundation", () => {
  it("leads with the bounded public-surface job", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "Know what the outside can see." }),
    ).toBeInTheDocument();
  });
});
