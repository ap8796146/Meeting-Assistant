from faster_whisper import download_model

# Download the "small" Whisper model into our own project folder
path = download_model("small", output_dir="models/whisper-small")
print("Model saved to:", path)