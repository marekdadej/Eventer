using Eventer.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20260328180000_AddProlyteRigBeamsToEvents")]
    public partial class AddProlyteRigBeamsToEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ProlyteRigTelebimBeam",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ProlyteRigLightBeam1",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ProlyteRigLightBeam2",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ProlyteRigTelebimBeam", table: "Events");
            migrationBuilder.DropColumn(name: "ProlyteRigLightBeam1", table: "Events");
            migrationBuilder.DropColumn(name: "ProlyteRigLightBeam2", table: "Events");
        }
    }
}
