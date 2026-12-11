import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AIAdvisor from "./AIAdvisor";
import { sendAdvisorMessage } from "../../services/aiAdvisorService";

jest.mock("../../Layouts/Farmerlayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("../../services/aiAdvisorService", () => ({
  sendAdvisorMessage: jest.fn(),
}));

describe("AIAdvisor", () => {
  beforeEach(() => {
    localStorage.clear();
    sendAdvisorMessage.mockReset();
    sendAdvisorMessage.mockImplementation(async ({ conversationId }) => ({
      answer: "Check soil moisture before watering.",
      conversationId,
      sources: [],
    }));
  });

  it("shows the agricultural welcome and suggested questions", () => {
    render(<AIAdvisor />);

    expect(screen.getByText("Welcome to FarmChainX Krishi AI 🌱")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Why are my rice leaves turning yellow/i })
    ).toBeInTheDocument();
  });

  it("sends a text question and the selected language to the backend service", async () => {
    render(<AIAdvisor />);

    fireEvent.change(screen.getByLabelText("Advisor response language"), {
      target: { value: "Telugu" },
    });
    fireEvent.change(screen.getByLabelText("Message FarmChainX Krishi AI"), {
      target: { value: "How often should I water my tomato crop?" },
    });
    fireEvent.keyDown(screen.getByLabelText("Message FarmChainX Krishi AI"), {
      key: "Enter",
      code: "Enter",
      charCode: 13,
    });

    await waitFor(() =>
      expect(sendAdvisorMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "How often should I water my tomato crop?",
          language: "Telugu",
          image: null,
        })
      )
    );
    expect(await screen.findByText("Check soil moisture before watering.")).toBeInTheDocument();
    expect(screen.queryByText("📚 Sources used")).not.toBeInTheDocument();
  });

  it("previews an attached crop image before sending it", async () => {
    render(<AIAdvisor />);
    const image = new File(["crop"], "tomato-leaf.png", { type: "image/png" });

    fireEvent.change(
      screen.getByLabelText("Attach crop image", {
        selector: 'input[type="file"]',
      }),
      {
        target: { files: [image] },
      }
    );

    expect(await screen.findByAltText("Selected crop attachment")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() =>
      expect(sendAdvisorMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Please diagnose this crop image.",
          image,
        })
      )
    );
  });

  it("shows a useful backend configuration error", async () => {
    sendAdvisorMessage.mockRejectedValue({
      response: {
        status: 503,
        data: {
          title: "Service Unavailable",
          detail: "Set GEMINI_API_KEY on the backend.",
        },
      },
    });
    render(<AIAdvisor />);
    fireEvent.change(screen.getByLabelText("Message FarmChainX Krishi AI"), {
      target: { value: "How do I care for my crop?" },
    });
    fireEvent.keyDown(screen.getByLabelText("Message FarmChainX Krishi AI"), {
      key: "Enter",
      code: "Enter",
      charCode: 13,
    });

    expect(await screen.findByText("Set GEMINI_API_KEY on the backend.")).toBeInTheDocument();
  });
});
