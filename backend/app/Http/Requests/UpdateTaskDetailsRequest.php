<?php

namespace App\Http\Requests;

use App\Models\Task;
use App\Models\Workspace;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateTaskDetailsRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $workspace = $this->route('workspace');
        $task = $this->route('task');
        $user = $this->user();

        return $workspace instanceof Workspace
            && $task instanceof Task
            && $user !== null
            && ($workspace->isOwner($user) || $task->creator_id === $user->id);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:5000'],
            'due_date' => ['nullable', 'date'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'title.required' => 'Isi judul tugas terlebih dahulu.',
            'title.max' => 'Judul tugas maksimal 160 karakter.',
            'description.max' => 'Deskripsi maksimal 5000 karakter.',
            'due_date.date' => 'Isi tenggat dengan tanggal yang valid.',
        ];
    }
}
