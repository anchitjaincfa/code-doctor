import { render, screen } from "@testing-library/react";
import Home from "./page";

describe("foundation", () => {
  it("leads with the bounded public-surface job", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "See what your software hands to anyone who visits it." }),
    ).toBeInTheDocument();
  });
});
