-- CreateIndex
CREATE INDEX "Artwork_artistId_status_createdAt_idx" ON "Artwork"("artistId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Artwork_status_createdAt_idx" ON "Artwork"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Message_orderId_idx" ON "Message"("orderId");

-- CreateIndex
CREATE INDEX "Order_email_idx" ON "Order"("email");

-- CreateIndex
CREATE INDEX "Order_paymentStatus_createdAt_idx" ON "Order"("paymentStatus", "createdAt");

-- CreateIndex
CREATE INDEX "Order_shippingStatus_idx" ON "Order"("shippingStatus");

-- CreateIndex
CREATE INDEX "OrderItem_qrCodeId_idx" ON "OrderItem"("qrCodeId");

-- CreateIndex
CREATE INDEX "WishlistItem_artworkId_idx" ON "WishlistItem"("artworkId");

