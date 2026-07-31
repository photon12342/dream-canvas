import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { CreateGenerationDto } from "./dto/create-generation.dto";
import { GenerationsService } from "./generations.service";

@Controller("generations")
export class GenerationsController {
  constructor(private readonly generations: GenerationsService) {}

  @Post()
  create(@Body() input: CreateGenerationDto) {
    return this.generations.create(input);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.generations.get(id);
  }
}
