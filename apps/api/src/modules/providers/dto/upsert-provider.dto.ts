import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from "class-validator";
import type { ProviderKind } from "../../../domain/types";

const PROVIDER_KINDS: ProviderKind[] = [
  "agnes",
  "openai-compatible",
  "volcengine",
  "kling",
  "minimax",
];

export class UpsertProviderDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @MaxLength(60)
  name: string;

  @IsIn(PROVIDER_KINDS)
  kind: ProviderKind;

  @IsString()
  @IsUrl({ require_tld: false })
  baseUrl: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  imageModel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  videoModel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  audioModel?: string;

  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  apiKey?: string;
}
