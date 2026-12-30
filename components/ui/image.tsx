"use client";
// next/image, but Cloudinary images are resized by Cloudinary instead of Vercel (lib/cloudinaryImage.ts).
// Use this everywhere in place of next/image. It is a client component so server pages can use it too:
// a loader function can't be passed from a server component.
import NextImage, { type ImageProps } from "next/image";
import { forwardRef } from "react";
import { cloudinaryLoader, isCloudinary } from "@/lib/cloudinaryImage";

const Image = forwardRef<HTMLImageElement, ImageProps>(function Image(props, ref) {
  const cloud = !props.unoptimized && !props.loader && isCloudinary(props.src);
  return <NextImage ref={ref} {...props} loader={cloud ? cloudinaryLoader : props.loader} />;
});

export default Image;
