import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { UpsertProviderDto } from "./dto/upsert-provider.dto";
import { ProvidersService } from "./providers.service";

@Controller("providers")
export class ProvidersController {
  constructor(private readonly providers: ProvidersService) {}

  @Get()
  list() {
    return this.providers.list();
  }

  @Post()
  upsert(@Body() input: UpsertProviderDto) {
    return this.providers.upsert(input);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.providers.remove(id);
  }
}
