import { Request, Response, NextFunction } from 'express';

export const uploadImageFile = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'No image file uploaded or invalid format. Please select a JPEG, PNG, or WebP image.',
      });
      return;
    }

    const relativeUrl = `/uploads/${req.file.filename}`;

    res.status(200).json({
      success: true,
      message: 'Product image uploaded successfully.',
      data: {
        url: relativeUrl,
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
      },
    });
  } catch (error) {
    next(error);
  }
};
