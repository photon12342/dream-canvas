import { IsString, MaxLength, MinLength } from "class-validator";

export class UpdateProjectDto {
  @IsString()
  @MinLength(1, { message: "项目名称不能为空" })
  @MaxLength(80, { message: "项目名称不能超过 80 个字符" })
  name!: string;
}
