import API from "../api/api";

const encodeImage = (image) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string" || !dataUrl.includes(",")) {
        reject(new Error("Could not read the selected crop image."));
        return;
      }
      resolve({
        name: image.name,
        mimeType: image.type,
        dataBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
      });
    };
    reader.onerror = () => reject(new Error("Could not read the selected crop image."));
    reader.readAsDataURL(image);
  });

export const sendAdvisorMessage = async ({
  conversationId,
  message,
  language,
  conversationContext,
  image,
}) => {
  const response = await API.post("/ai/chat", {
    conversationId,
    message,
    language,
    conversationContext,
    image: image ? await encodeImage(image) : null,
  });

  if (!response.data?.answer || !response.data?.conversationId) {
    throw new Error("The AI service returned an incomplete response.");
  }
  return response.data;
};
