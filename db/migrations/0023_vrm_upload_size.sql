-- Existing evidence and its immutable trigger remain unchanged.
-- Only validated VRM metadata permits files above the original GLB cap.
ALTER TABLE avatar_assets DROP CONSTRAINT avatar_assets_bytes_check;
ALTER TABLE avatar_assets ADD CONSTRAINT avatar_assets_bytes_check
 CHECK (octet_length(bytes)<=10485760 OR
        (COALESCE(metadata->>'format','')='vrm' AND octet_length(bytes)<=52428800));
