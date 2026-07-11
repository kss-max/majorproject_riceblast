const axios = require("axios");

/**
 * IMAGE PREDICTION CONTROLLER
 * Handles image-only disease classification using Hugging Face model
 */

const HF_IMAGE_API = process.env.HF_IMAGE_API || "https://koushiksaya-rice-model-image.hf.space/predict";

/**
 * POST /api/image/predict
 * Only performs image classification, no environmental analysis
 */
async function imageOnlyPredict(req, res) {
  try {
    // Get image file from request
    const imageFile = req.file;

    if (!imageFile) {
      return res.status(400).json({
        status: "error",
        message: "No image file provided",
      });
    }

    // Create FormData for image upload
    const formData = new FormData();
    formData.append("file", imageFile.buffer, imageFile.originalname);

    // Call Hugging Face API
    console.log("🖼️  Calling Hugging Face for image classification...");
    const response = await axios.post(HF_IMAGE_API, formData, {
      headers: {
        ...formData.getHeaders(),
        Accept: "application/json",
      },
      timeout: 90000,
    });

    // Return response
    return res.status(200).json({
      status: "success",
      disease: response.data.predicted_class_display,
      confidence: response.data.confidence,
      predicted_class: response.data.predicted_class,
      message: response.data.message,
      all_predictions: response.data.all_predictions,
    });
  } catch (error) {
    console.error("❌ Image prediction error:", error.message);
    return res.status(500).json({
      status: "error",
      message: error.message || "Image prediction failed",
    });
  }
}

module.exports = {
  imageOnlyPredict,
};
