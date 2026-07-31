import { IsIn, IsInt, IsOptional, IsString, MaxLength } from "class-validator";
import type { GenerationKind } from "../../../domain/types";

const GENERATION_KINDS: GenerationKind[] = [
  "image",
  "video",
  "audio",
  "compose",
];

export class CreateGenerationDto {
  @IsString()
  projectId: string;

  @IsString()
  nodeId: string;

  @IsString()
  providerId: string;

  @IsIn(GENERATION_KINDS)
  kind: GenerationKind;

  @IsString()
  @MaxLength(12_000)
  prompt: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  ratio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  resolution?: string;

  @IsOptional()
  @IsInt()
  duration?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2_000_000)
  image?: string;
}
