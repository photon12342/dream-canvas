import { IsOptional, IsString, MaxLength } from "class-validator";

export class CreateProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  description?: string;
}
