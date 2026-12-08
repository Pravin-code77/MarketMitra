import React, { useState, useRef } from 'react';
import { Upload, X, AlertCircle, RefreshCw } from 'lucide-react';
import { aiService } from '../services/aiService.js';

interface ImageUploaderProps {
  currentImageUrl?: string;
  onImageUploaded: (url: string) => void;
  onImageRemoved: () => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  currentImageUrl,
  onImageUploaded,
  onImageRemoved,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndProcessFile = async (file: File) => {
    setErrorMessage(null);

    // Validate type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMessage('Invalid file format. Please upload JPEG, PNG, or WebP images only.');
      return;
    }

    // Validate size (max 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setErrorMessage('File size exceeds the 5MB limit. Please choose a smaller image.');
      return;
    }

    // Generate local preview immediately for great UX
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);

    // Upload to backend
    setIsUploading(true);
    try {
      const res = await aiService.uploadProductImage(file);
      onImageUploaded(res.url);
    } catch (err: any) {
      console.error('[ImageUpload] Error:', err);
      setErrorMessage(
        err.response?.data?.message || 'Failed to upload image to server. Please try again.'
      );
      setPreviewUrl(null);
      onImageRemoved();
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreviewUrl(null);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onImageRemoved();
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        id="product-image-input"
      />

      {previewUrl ? (
        <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-900/5 group aspect-video max-h-72 flex items-center justify-center">
          <img
            src={previewUrl}
            alt="Product preview"
            className="w-full h-full object-contain"
          />

          {isUploading && (
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex flex-col items-center justify-center text-white">
              <RefreshCw className="w-8 h-8 animate-spin text-teal-400 mb-2" />
              <p className="text-sm font-semibold">Uploading to secure storage...</p>
            </div>
          )}

          {!isUploading && (
            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-1.5 bg-white/90 hover:bg-white text-slate-800 text-xs font-semibold rounded-lg shadow transition-colors flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Replace Image
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="px-3.5 py-1.5 bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold rounded-lg shadow transition-colors flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-xl p-8 text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-teal-50/20 group"
        >
          <div className="w-12 h-12 rounded-full bg-slate-100 group-hover:bg-teal-100 text-slate-500 group-hover:text-teal-600 mx-auto flex items-center justify-center mb-3 transition-colors">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-700">
            Click to upload product image or drag and drop
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Supports JPEG, PNG, or WebP (Maximum 5MB)
          </p>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
