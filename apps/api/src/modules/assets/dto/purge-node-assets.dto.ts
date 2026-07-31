import { ArrayNotEmpty, IsArray, IsOptional, IsString } from "class-validator";

export class PurgeNodeAssetsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  nodeIds: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaUrls?: string[];
}
