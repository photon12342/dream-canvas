import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { DatabaseModule } from "./infrastructure/database/database.module";
import { AssetsModule } from "./modules/assets/assets.module";
import { GenerationsModule } from "./modules/generations/generations.module";
import { ProjectsModule } from "./modules/projects/projects.module";
import { ProvidersModule } from "./modules/providers/providers.module";

@Module({
  imports: [
    DatabaseModule,
    ProjectsModule,
    ProvidersModule,
    GenerationsModule,
    AssetsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
